// The member list, who may do what to whom, and the leaderboard. Members see names, roles and join
// dates; no route here ever returns an email or a phone number.
import { and, asc, count, desc, eq, gt, ilike, inArray, not, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { communityLikes, communityLog, communityMembers, type CommunityMember } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { levelNames, levelOf, LEVELS, standing } from "../lib/levels.js";
import { endMembership, isActive, liftBan, stateOf, type Inside, type MemberState } from "./membership.js";

const PAGE = 30;
export const MEMBER_FILTERS = ["active", "expired", "removed", "banned"] as const;

const levelView = (points: number, own: string[] | null) => ({ level: levelOf(points), levelName: levelNames(own)[levelOf(points) - 1]! });

/** Everyone in it, the owner and moderators first, then the newest. Only staff can look at who has gone. */
export async function listMembers({ community, member: me, staff }: Inside, { search, filter, page }: { search: string; filter: Exclude<MemberState, "none">; page: number }) {
  if (filter !== "active" && !staff) throw new HttpError(403, "Only the owner and moderators can see that", "not_allowed");
  const which = filter === "active" ? isActive : filter === "expired" ? and(eq(communityMembers.status, "active"), not(isActive)) : eq(communityMembers.status, filter);
  const where = and(eq(communityMembers.communityId, community.id), which, search ? ilike(communityMembers.name, `%${search.replace(/[\\%_]/g, "\\$&")}%`) : undefined);
  const [rows, [total]] = await Promise.all([
    db.select().from(communityMembers).where(where).orderBy(asc(communityMembers.role), desc(communityMembers.joinedAt), asc(communityMembers.id)).limit(PAGE).offset(page * PAGE),
    db.select({ n: count() }).from(communityMembers).where(where),
  ]);
  return {
    total: total!.n, more: (page + 1) * PAGE < total!.n,
    members: rows.map((m) => ({
      id: m.id, name: m.name, role: m.role, state: stateOf(m), joinedAt: m.joinedAt, ...levelView(m.points, community.levelNames), me: m.id === me.id,
      ...(staff ? { expiresAt: m.expiresAt } : {}),
    })),
  };
}

// ---------- Moderation ----------

const NOT_YOURS = "Only the owner can do that to a moderator";

export async function moderate(inside: Inside, memberId: string, action: "remove" | "ban" | "unban" | "promote" | "demote") {
  const { community, member: me, owner } = inside;
  await db.transaction(async (tx) => {
    const [them] = await tx.select().from(communityMembers).where(and(eq(communityMembers.id, memberId), eq(communityMembers.communityId, community.id))).for("update");
    if (!them) throw new HttpError(404, "Member not found", "not_found");
    if (them.id === me.id) throw new HttpError(400, "You can't do that to yourself", "self");
    // Nobody acts on the owner, and a moderator only acts on members
    if (them.role === "owner") throw new HttpError(403, "Nobody can do that to the owner", "not_allowed");
    if (!owner && (them.role === "moderator" || action === "promote" || action === "demote")) throw new HttpError(403, NOT_YOURS, "not_allowed");

    if (action === "ban") {
      if (them.status === "banned") return;
      await endMembership(tx, them, "banned");
    } else if (action === "unban") {
      if (them.status !== "banned") return;
      await liftBan(tx, them);
    } else if (action === "remove") {
      if (them.status !== "active") return;
      await endMembership(tx, them, "removed");
    } else {
      const role = action === "promote" ? "moderator" as const : "member" as const;
      if (them.role === role) return;
      if (role === "moderator" && stateOf(them) !== "active") throw new HttpError(409, "They need to be in the community first", "not_active");
      await tx.update(communityMembers).set({ role }).where(eq(communityMembers.id, them.id));
    }
    await tx.insert(communityLog).values({ communityId: community.id, actorName: me.name, action, targetName: them.name });
  });
}

export function moderationLog({ community }: Inside) {
  return db
    .select({ id: communityLog.id, actor: communityLog.actorName, action: communityLog.action, target: communityLog.targetName, details: communityLog.details, createdAt: communityLog.createdAt })
    .from(communityLog).where(eq(communityLog.communityId, community.id)).orderBy(desc(communityLog.id)).limit(100);
}

// ---------- Leaderboard ----------

export const PERIODS = { "7d": 7, "30d": 30, all: null } as const;

/** The most points from other people's likes, over a week, a month or for good. Only people who are still in it. */
export async function leaderboard({ community, member: me }: Inside, period: keyof typeof PERIODS) {
  if (!community.leaderboard) throw new HttpError(404, "The leaderboard is off in this community", "leaderboard_off");
  const names = levelNames(community.levelNames);
  const days = PERIODS[period];
  let rows: { id: string; points: number }[];
  if (days === null) {
    rows = await db.select({ id: communityMembers.id, points: communityMembers.points }).from(communityMembers)
      .where(and(eq(communityMembers.communityId, community.id), isActive, gt(communityMembers.points, 0))).orderBy(desc(communityMembers.points), asc(communityMembers.joinedAt)).limit(1000);
  } else {
    const n = count();
    rows = await db.select({ id: communityLikes.authorId, points: n }).from(communityLikes)
      .innerJoin(communityMembers, and(eq(communityMembers.id, communityLikes.authorId), isActive))
      .where(and(eq(communityLikes.communityId, community.id), sql`${communityLikes.authorId} <> ${communityLikes.memberId}`, gt(communityLikes.createdAt, new Date(Date.now() - days * 86_400_000))))
      .groupBy(communityLikes.authorId, communityMembers.joinedAt).orderBy(desc(n), asc(communityMembers.joinedAt)).limit(1000);
  }
  const top = rows.slice(0, 20);
  const people = top.length ? await db.select().from(communityMembers).where(inArray(communityMembers.id, top.map((r) => r.id))) : [];
  const at = rows.findIndex((r) => r.id === me.id);
  const view = (m: CommunityMember) => ({ id: m.id, name: m.name, role: m.role, level: levelOf(m.points), levelName: names[levelOf(m.points) - 1]! });
  return {
    period,
    top: top.map((r, i) => ({ rank: i + 1, points: r.points, me: r.id === me.id, ...view(people.find((p) => p.id === r.id)!) })),
    me: { rank: at < 0 ? null : at + 1, points: at < 0 ? 0 : rows[at]!.points, standing: standing(me.points, community.levelNames) },
    levels: names.map((name, i) => ({ level: i + 1, name, from: LEVELS[i]! })),
  };
}
