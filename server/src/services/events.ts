// Live sessions. Times are kept in UTC and shown in each person's own time, Lagos by default. The link to
// join is only ever given to someone enter() has let in.
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { communityEvents, communityMembers, communityRsvps, type CommunityEvent } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { nextTime } from "../lib/occurrence.js";
import { isActive, type Inside } from "./membership.js";
import { notify, sendSoon } from "./notices.js";
import { slowDown } from "./rate-limits.js";

const MAX_AHEAD = 50;
type EventInput = { title: string; description: string | null; link: string | null; startsAt: Date; endsAt: Date; weekly: boolean };

/** Zoom, Google Meet or Teams, so a link in a reminder can't lead somewhere else */
export function meetingLink(text: string) {
  let u: URL;
  try {
    u = new URL(text);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase();
  const known = host === "meet.google.com" || host === "teams.microsoft.com" || host === "teams.live.com" || /^([a-z0-9-]+\.)*zoom\.(us|com)$/.test(host);
  return u.protocol === "https:" && !u.port && !u.username && known ? u.toString() : null;
}

/** What's coming up, soonest first, and what's just been */
export async function listEvents({ community, member }: Inside) {
  const rows = await db
    .select({
      event: communityEvents,
      going: sql<number>`(select count(*) from community_rsvps r join community_members m on m.id = r.member_id where r.event_id = "community_events"."id" and m.status = 'active' and (m.expires_at is null or m.expires_at > now()))`.mapWith(Number),
      imGoing: sql<boolean>`exists (select 1 from community_rsvps r where r.event_id = "community_events"."id" and r.member_id = ${member.id})`,
    })
    .from(communityEvents)
    .where(and(eq(communityEvents.communityId, community.id), isNull(communityEvents.cancelledAt), sql`(${communityEvents.weekly} or ${communityEvents.endsAt} > now() - interval '60 days')`))
    .orderBy(asc(communityEvents.startsAt)).limit(200);
  const now = new Date();
  const events = rows.map(({ event: e, ...r }) => ({ id: e.id, title: e.title, description: e.description, link: e.link, weekly: e.weekly, ...nextTime(e, now), ...r }));
  const by = (a: { startsAt: Date }, b: { startsAt: Date }) => a.startsAt.getTime() - b.startsAt.getTime();
  return { upcoming: events.filter((e) => e.endsAt > now).sort(by), past: events.filter((e) => e.endsAt <= now).sort((a, b) => by(b, a)).slice(0, 10) };
}

async function find(communityId: string, id: string): Promise<CommunityEvent> {
  const [event] = await db.select().from(communityEvents).where(and(eq(communityEvents.id, id), eq(communityEvents.communityId, communityId), isNull(communityEvents.cancelledAt)));
  if (!event) throw new HttpError(404, "Event not found", "not_found");
  return event;
}

export async function createEvent({ community, member }: Inside, input: EventInput) {
  await slowDown(member.id, [{ name: "community:event", max: 20, seconds: 86_400 }]);
  const rows = await db.select({ id: communityEvents.id }).from(communityEvents).where(and(eq(communityEvents.communityId, community.id), isNull(communityEvents.cancelledAt), sql`(${communityEvents.weekly} or ${communityEvents.endsAt} > now())`)).limit(MAX_AHEAD);
  if (rows.length >= MAX_AHEAD) throw new HttpError(400, `You can have ${MAX_AHEAD} events coming up`, "too_many_events");
  const [event] = await db.insert(communityEvents).values({ ...input, communityId: community.id }).returning();
  return { id: event!.id };
}

const going = (eventId: string) =>
  db.select({ id: communityMembers.id, emailEvents: communityMembers.emailEvents }).from(communityRsvps).innerJoin(communityMembers, and(eq(communityMembers.id, communityRsvps.memberId), isActive)).where(eq(communityRsvps.eventId, eventId));

const when = new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

async function tellThem(event: CommunityEvent, by: string, text: string) {
  const people = (await going(event.id)).filter((p) => p.id !== by);
  await notify(db, people.map((p) => ({ communityId: event.communityId, memberId: p.id, kind: "event" as const, eventId: event.id, text, email: p.emailEvents ? "pending" as const : "none" as const })));
  if (people.length) sendSoon();
}

export async function updateEvent({ community, member }: Inside, id: string, input: EventInput) {
  const before = await find(community.id, id);
  const [event] = await db.update(communityEvents).set(input).where(eq(communityEvents.id, id)).returning();
  if (before.startsAt.getTime() !== input.startsAt.getTime()) await tellThem(event!, member.id, `“${input.title}” has moved to ${when.format(nextTime(event!).startsAt)} (Lagos time)`);
}

export async function cancelEvent({ community, member }: Inside, id: string) {
  const event = await find(community.id, id);
  await tellThem(event, member.id, `“${event.title}” has been cancelled`);
  await db.update(communityEvents).set({ cancelledAt: new Date() }).where(eq(communityEvents.id, id));
}

export async function setGoing({ community, member }: Inside, id: string, yes: boolean) {
  const event = await find(community.id, id);
  if (yes && nextTime(event).endsAt <= new Date()) throw new HttpError(409, "That event is over", "event_over");
  if (yes) await db.insert(communityRsvps).values({ eventId: id, memberId: member.id }).onConflictDoNothing();
  else await db.delete(communityRsvps).where(and(eq(communityRsvps.eventId, id), eq(communityRsvps.memberId, member.id)));
}
