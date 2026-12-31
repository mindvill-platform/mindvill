// What members are told, in the app and by email. Whatever happens in a community writes a notice first,
// and the emails are sent afterwards from those rows, so nobody waits for an email to go and one that
// fails is tried again. Several notices for the same person go in one email.
import { and, count, desc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { communities, communityEvents, communityMembers, communityNotices, communityRsvps, profiles, stores, type CommunityMember } from "../db/schema.js";
import { env } from "../env.js";
import { inBackground } from "../lib/background.js";
import { escapeHtml, sendEmails, type Email } from "../lib/email.js";
import { HttpError } from "../lib/errors.js";
import { groupBy } from "../lib/group.js";
import { nextTime } from "../lib/occurrence.js";
import { isActive, stateOf, type Tx } from "./membership.js";

type On = typeof db | Tx;
type Notice = typeof communityNotices.$inferInsert;
const HOUR = 3_600_000;
const TRIES = 3;
const BATCH = 100;

/** Adds notices. One with a onceKey that's already there is skipped. */
export async function notify(on: On, notices: Notice[]) {
  for (let i = 0; i < notices.length; i += 500) await on.insert(communityNotices).values(notices.slice(i, i + 500)).onConflictDoNothing({ target: communityNotices.onceKey });
}

export const sendSoon = () => inBackground("community emails", sendPending);

// ---------- In the app ----------

export async function listNotices(member: CommunityMember) {
  const mine = eq(communityNotices.memberId, member.id);
  const [notices, [unread]] = await Promise.all([
    db.select({
      id: communityNotices.id, kind: communityNotices.kind, text: communityNotices.text, postId: communityNotices.postId, commentId: communityNotices.commentId, eventId: communityNotices.eventId,
      read: sql<boolean>`${communityNotices.readAt} is not null`, createdAt: communityNotices.createdAt,
    }).from(communityNotices).where(mine).orderBy(desc(communityNotices.createdAt)).limit(50),
    db.select({ n: count() }).from(communityNotices).where(and(mine, isNull(communityNotices.readAt))),
  ]);
  return { notices, unread: unread?.n ?? 0 };
}

export async function unreadCount(memberId: string) {
  const [row] = await db.select({ n: count() }).from(communityNotices).where(and(eq(communityNotices.memberId, memberId), isNull(communityNotices.readAt)));
  return row?.n ?? 0;
}

export async function markAllRead(member: CommunityMember) {
  await db.update(communityNotices).set({ readAt: new Date() }).where(and(eq(communityNotices.memberId, member.id), isNull(communityNotices.readAt)));
}

// ---------- By email ----------

type Due = { notice: typeof communityNotices.$inferSelect; member: CommunityMember; email: string; community: string; slug: string };

function emailFor(due: Due[]): Email {
  const { member, email, community, slug } = due[0]!;
  const place = `${env.siteUrl}/community/${slug}`;
  const linkOf = (n: Due["notice"]) => (n.eventId ? `${place}/events` : n.postId ? `${place}/posts/${n.postId}` : place);
  const stop = `${env.siteUrl}/unsubscribe/${member.unsubscribeToken}`;
  const lines = due.map((d) => ({ text: d.notice.text, link: linkOf(d.notice) }));
  const footer = `You get these because you're in ${community}.`;
  return {
    to: email,
    subject: due.length === 1 ? due[0]!.notice.text.slice(0, 140) : `${due.length} updates from ${community}`,
    text: [`Hi ${member.name.split(" ")[0]},`, ...lines.map((l) => `${l.text}\n${l.link}`), footer, `Choose your emails or stop them: ${stop}`].join("\n\n"),
    html: `<!doctype html><html><body style="margin:0;background:#f5f7fc;font-family:Arial,Helvetica,sans-serif;color:#0b1230">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
  <p style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#4a5578;margin:0 0 16px">${escapeHtml(community)}</p>
  ${lines.map((l) => `<p style="font-size:16px;line-height:1.5;margin:0 0 8px">${escapeHtml(l.text)}</p>
  <p style="margin:0 0 24px"><a href="${escapeHtml(l.link)}" style="color:#315cff;font-weight:bold">Open it</a></p>`).join("\n  ")}
  <p style="font-size:13px;line-height:1.5;color:#4a5578;margin:24px 0 0">${escapeHtml(footer)} <a href="${stop}" style="color:#315cff">Choose your emails or stop them</a>.</p>
</div></body></html>`,
    // Mail apps show their own "Unsubscribe" button for this
    headers: { "List-Unsubscribe": `<${stop}/now>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

const wants = (m: CommunityMember, kind: Due["notice"]["kind"]) => (kind === "announcement" ? m.emailAnnouncements : kind === "event" ? m.emailEvents : m.emailReplies);

/** Sends what's waiting. Two of these at once share the work: each notice is taken by one of them. */
export async function sendPending() {
  const done = { sent: 0, failed: 0 };
  if (!env.resendApiKey) {
    console.info("[email] RESEND_API_KEY not set, so community emails aren't going out");
    return done;
  }
  // Old news isn't worth an email
  await db.update(communityNotices).set({ email: "failed" }).where(and(inArray(communityNotices.email, ["pending", "sending"]), lt(communityNotices.createdAt, new Date(Date.now() - 24 * HOUR))));
  for (let round = 0; round < 20; round++) {
    const taken = await db
      .update(communityNotices)
      .set({ email: "sending", emailAt: new Date(), emailTries: sql`${communityNotices.emailTries} + 1` })
      .where(sql`${communityNotices.id} in (
        select id from community_notices
        where email = 'pending' or (email = 'sending' and email_at < now() - interval '10 minutes')
        order by created_at limit ${BATCH} for update skip locked)`)
      .returning({ id: communityNotices.id });
    if (!taken.length) break;
    const rows: Due[] = await db
      .select({ notice: communityNotices, member: communityMembers, email: profiles.email, community: communities.name, slug: stores.slug })
      .from(communityNotices)
      .innerJoin(communityMembers, eq(communityMembers.id, communityNotices.memberId))
      .innerJoin(profiles, eq(profiles.id, communityMembers.userId))
      .innerJoin(communities, eq(communities.id, communityNotices.communityId))
      .innerJoin(stores, eq(stores.id, communities.storeId))
      .where(inArray(communityNotices.id, taken.map((t) => t.id)))
      .orderBy(communityNotices.createdAt);
    const set = (ids: string[], email: "none" | "sent" | "failed" | "pending") => (ids.length ? db.update(communityNotices).set({ email }).where(inArray(communityNotices.id, ids)) : null);
    // They may have left, been removed or turned emails off since
    const go = rows.filter((r) => stateOf(r.member) === "active" && wants(r.member, r.notice.kind));
    await set(rows.filter((r) => !go.includes(r)).map((r) => r.notice.id), "none");
    const people = groupBy(go, (r) => r.member.id);
    if (!people.length) continue;
    if ((await sendEmails(people.map(emailFor))) === people.length) {
      await set(go.map((r) => r.notice.id), "sent");
      done.sent += people.length;
    } else {
      await set(go.filter((r) => r.notice.emailTries < TRIES).map((r) => r.notice.id), "pending");
      await set(go.filter((r) => r.notice.emailTries >= TRIES).map((r) => r.notice.id), "failed");
      done.failed += people.length;
      break; // the email service is having trouble: leave the rest for the next run
    }
  }
  return done;
}

// ---------- Event reminders ----------

const lagosTime = new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

/**
 * Tells people who said they're going, a day before and an hour before. Each is written once per person
 * per time, so this can run as often as it likes. A WhatsApp reminder would be sent from the same rows.
 */
export async function remindOfEvents(now = new Date()) {
  const events = await db
    .select()
    .from(communityEvents)
    .where(and(isNull(communityEvents.cancelledAt), sql`(${communityEvents.weekly} or ${communityEvents.startsAt} between now() and now() + interval '25 hours')`));
  for (const event of events) {
    const starts = nextTime(event, now).startsAt;
    const away = starts.getTime() - now.getTime();
    if (away <= 0 || away > 24 * HOUR) continue;
    const stage = away <= HOUR ? "1h" : "24h";
    const going = await db
      .select({ id: communityMembers.id })
      .from(communityRsvps)
      .innerJoin(communityMembers, and(eq(communityMembers.id, communityRsvps.memberId), isActive))
      // Someone who has just said yes doesn't need telling about tomorrow
      .where(and(eq(communityRsvps.eventId, event.id), stage === "24h" ? lt(communityRsvps.createdAt, new Date(starts.getTime() - 24 * HOUR)) : undefined));
    await notify(db, going.map((m) => ({
      communityId: event.communityId, memberId: m.id, kind: "event" as const, eventId: event.id, email: "pending" as const,
      text: stage === "1h" ? `“${event.title}” starts within the hour` : `“${event.title}” is coming up: ${lagosTime.format(starts)} (Lagos time)`,
      onceKey: `event:${event.id}:${starts.toISOString()}:${stage}:${m.id}`,
    })));
  }
}

let lastRun = 0;
export async function communityJobs() {
  lastRun = Date.now();
  await remindOfEvents();
  return sendPending();
}

/** Every few minutes, a visit to any community also does the jobs above, after its own answer has gone. */
export function jobsNowAndThen() {
  if (Date.now() - lastRun < 5 * 60_000) return;
  lastRun = Date.now();
  inBackground("community jobs", communityJobs);
}

// ---------- Unsubscribing, from the link in an email ----------

export type EmailChoices = { emailReplies: boolean; emailAnnouncements: boolean; emailEvents: boolean };

async function byToken(token: string) {
  const [row] = await db.select({ member: communityMembers, community: communities.name }).from(communityMembers)
    .innerJoin(communities, eq(communities.id, communityMembers.communityId)).where(eq(communityMembers.unsubscribeToken, token));
  if (!row) throw new HttpError(404, "This link isn't valid", "not_found");
  return row;
}
const choicesOf = ({ emailReplies, emailAnnouncements, emailEvents }: CommunityMember): EmailChoices => ({ emailReplies, emailAnnouncements, emailEvents });

export async function emailChoices(token: string) {
  const { member, community } = await byToken(token);
  return { community, choices: choicesOf(member) };
}

export async function setEmailChoices(token: string, choices: EmailChoices) {
  const { member, community } = await byToken(token);
  await db.update(communityMembers).set(choices).where(eq(communityMembers.id, member.id));
  return { community, choices };
}
