// Who's in a community, and what they may do there. Every route that reads or writes anything in a
// community goes through enter() below, so the rule is in one place. RLS closes the tables to
// everything but this server.
//
// Someone gets in with a grant: they joined a free community, were invited, or bought a product that
// comes with it. Grants are kept by email, so a buyer without an account finds theirs when they sign up.
// When their time is up, the order is refunded or they're removed, the grant ends and so does access.
import { randomBytes } from "node:crypto";
import { and, count, desc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { communities, communityGrants, communityMembers, communityProducts, orders, profiles, stores, type Community, type CommunityMember, type Store } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { teachingFor } from "./teaching.js";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type On = typeof db | Tx;
const DAY = 86_400_000;

export type MemberState = "none" | "active" | "expired" | "removed" | "banned";

export function stateOf(member: Pick<CommunityMember, "status" | "expiresAt"> | null | undefined): MemberState {
  if (!member) return "none";
  if (member.status !== "active") return member.status;
  return member.expiresAt && member.expiresAt <= new Date() ? "expired" : "active";
}

/** The same rule for a query over many members */
export const isActive = and(eq(communityMembers.status, "active"), or(isNull(communityMembers.expiresAt), sql`${communityMembers.expiresAt} > now()`))!;

const firstName = (name: string | null | undefined) => name?.trim().replace(/\s+/g, " ").slice(0, 60) || null;

// ---------- Letting people in ----------

/** Works out from the grants how long someone is in for. Buying again adds to the time they have left. */
async function recompute(tx: Tx, communityId: string, person: { id: string; email: string; fullName: string | null }, { back }: { back: boolean }) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`member:${communityId}:${person.id}`}))`);
  const [member] = await tx.select().from(communityMembers).where(and(eq(communityMembers.communityId, communityId), eq(communityMembers.userId, person.id)));
  if (member?.role === "owner") return;
  const grants = await tx
    .select()
    .from(communityGrants)
    .where(and(eq(communityGrants.communityId, communityId), eq(communityGrants.email, person.email), isNull(communityGrants.revokedAt)))
    .orderBy(communityGrants.startsAt);
  if (!grants.length) {
    if (member && stateOf(member) === "active") await tx.update(communityMembers).set({ expiresAt: new Date() }).where(eq(communityMembers.id, member.id));
    return;
  }
  let ends: number | null = 0;
  for (const g of grants) ends = ends === null || g.days === null ? null : Math.max(ends, g.startsAt.getTime()) + g.days * DAY;
  const set = { expiresAt: ends === null ? null : new Date(ends), sourceOrderId: grants.findLast((g) => g.orderId)?.orderId ?? null };
  if (!member) {
    await tx.insert(communityMembers).values({
      communityId, userId: person.id, name: firstName(person.fullName) ?? "New member", ...set, unsubscribeToken: randomBytes(24).toString("base64url"),
    });
    return;
  }
  // A ban outlasts any purchase. Someone who left or was removed comes back only with something new.
  await tx.update(communityMembers).set({ ...set, ...(back && member.status === "removed" ? { status: "active" as const } : {}) }).where(eq(communityMembers.id, member.id));
}

const accountFor = async (on: On, email: string) => (await on.select({ id: profiles.id, email: profiles.email, fullName: profiles.fullName }).from(profiles).where(eq(profiles.email, email)))[0];

/** Lets someone in by hand (joining a free community, or an invitation). */
export async function grant(communityId: string, email: string, kind: "free" | "invite") {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`grant:${communityId}:${email}`}))`);
    const [has] = await tx.select({ id: communityGrants.id }).from(communityGrants)
      .where(and(eq(communityGrants.communityId, communityId), eq(communityGrants.email, email), eq(communityGrants.kind, kind), isNull(communityGrants.revokedAt)));
    if (!has) await tx.insert(communityGrants).values({ communityId, email, kind });
    const person = await accountFor(tx, email);
    if (person) await recompute(tx, communityId, person, { back: true });
  });
}

/**
 * Brings a purchase and the community in line: paid lets the buyer in, refunded or taken back ends it.
 * Call it whenever an order changes. Repeating it changes nothing.
 */
export async function syncOrder(orderId: string, on: On = db) {
  await on.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId));
    if (!order) return;
    const [existing] = await tx.select().from(communityGrants).where(eq(communityGrants.orderId, orderId));
    let communityId = existing?.communityId;
    let changed = false;
    if (order.status === "paid" && !existing) {
      const [link] = await tx.select().from(communityProducts).where(eq(communityProducts.productId, order.productId));
      const paidAt = order.paidAt ?? order.createdAt;
      if (!link || (paidAt < link.createdAt && !link.includePast)) return;
      communityId = link.communityId;
      const added = await tx.insert(communityGrants).values({ communityId, email: order.buyerEmail, kind: "order", orderId, days: link.accessDays, startsAt: paidAt }).onConflictDoNothing().returning();
      changed = added.length > 0;
    } else if (order.status === "paid" && existing?.revokedFor === "order") {
      await tx.update(communityGrants).set({ revokedAt: null, revokedFor: null }).where(eq(communityGrants.id, existing.id));
      changed = true;
    } else if (order.status !== "paid" && existing && !existing.revokedAt) {
      await tx.update(communityGrants).set({ revokedAt: new Date(), revokedFor: "order" }).where(eq(communityGrants.id, existing.id));
      changed = true;
    }
    if (!changed || !communityId) return;
    const person = await accountFor(tx, order.buyerEmail);
    if (person) await recompute(tx, communityId, person, { back: order.status === "paid" });
  });
}

/** What they've paid for but aren't in yet: they bought before having an account, or a step was missed. */
async function claim(communityId: string, person: { id: string; email: string; fullName: string | null }) {
  const waiting = await db
    .select({ id: orders.id })
    .from(orders)
    .innerJoin(communityProducts, eq(communityProducts.productId, orders.productId))
    .leftJoin(communityGrants, eq(communityGrants.orderId, orders.id))
    .where(and(eq(communityProducts.communityId, communityId), eq(orders.buyerEmail, person.email), eq(orders.status, "paid"), isNull(communityGrants.id)));
  for (const o of waiting) await syncOrder(o.id);
  // Invited, or paid, before signing up: the grant is there and the member isn't
  const [grant] = await db.select({ id: communityGrants.id }).from(communityGrants)
    .where(and(eq(communityGrants.communityId, communityId), eq(communityGrants.email, person.email), isNull(communityGrants.revokedAt))).limit(1);
  if (grant) await db.transaction((tx) => recompute(tx, communityId, person, { back: false }));
}

/** For someone who left by themselves and still has what they paid for. Being removed ends that, so it finds nothing. */
export async function comeBack(communityId: string, person: Viewer) {
  await db.transaction((tx) => recompute(tx, communityId, person, { back: true }));
  const [member] = await db.select().from(communityMembers).where(and(eq(communityMembers.communityId, communityId), eq(communityMembers.userId, person.id)));
  return stateOf(member) === "active";
}

/** Everyone who bought a product, once the owner says earlier buyers may come in. Returns the emails that weren't in yet. */
export async function grantPastBuyers(communityId: string, productId: string) {
  await db.update(communityProducts).set({ includePast: true }).where(and(eq(communityProducts.communityId, communityId), eq(communityProducts.productId, productId)));
  const buyers = await db
    .select({ id: orders.id, email: orders.buyerEmail })
    .from(orders)
    .leftJoin(communityGrants, eq(communityGrants.orderId, orders.id))
    .where(and(eq(orders.productId, productId), eq(orders.status, "paid"), isNull(communityGrants.id)))
    .limit(2000);
  for (let i = 0; i < buyers.length; i += 10) await Promise.all(buyers.slice(i, i + 10).map((b) => syncOrder(b.id)));
  return [...new Set(buyers.map((b) => b.email))];
}

/** Ends someone's stay. Removed people can come back by joining or buying again; banned people can't. */
export async function endMembership(tx: Tx, member: CommunityMember, status: "removed" | "banned") {
  await tx.update(communityMembers).set({ status, role: "member" }).where(eq(communityMembers.id, member.id));
  const [person] = await tx.select({ email: profiles.email }).from(profiles).where(eq(profiles.id, member.userId));
  // A ban keeps the grants, so lifting it gives back what they'd paid for
  if (status === "removed") {
    await tx.update(communityGrants).set({ revokedAt: new Date(), revokedFor: "removed" }).where(and(eq(communityGrants.communityId, member.communityId), eq(communityGrants.email, person!.email), isNull(communityGrants.revokedAt)));
  }
}

/** Lifts a ban. They're back to whatever they'd paid for or been given. */
export async function liftBan(tx: Tx, member: CommunityMember) {
  await tx.update(communityMembers).set({ status: "active" }).where(eq(communityMembers.id, member.id));
  const [person] = await tx.select({ id: profiles.id, email: profiles.email, fullName: profiles.fullName }).from(profiles).where(eq(profiles.id, member.userId));
  await recompute(tx, member.communityId, person!, { back: false });
}

/** Before taking money: a banned person can't buy their way back. */
export async function assertNotBanned(productId: string, email: string) {
  const [banned] = await db
    .select({ id: communityMembers.id })
    .from(communityProducts)
    .innerJoin(communityMembers, and(eq(communityMembers.communityId, communityProducts.communityId), eq(communityMembers.status, "banned")))
    .innerJoin(profiles, and(eq(profiles.id, communityMembers.userId), eq(profiles.email, email)))
    .where(eq(communityProducts.productId, productId));
  if (banned) throw new HttpError(403, "This can't be bought with that email. Contact the seller if you think that's a mistake.", "buyer_blocked");
}

// ---------- The one check ----------

export type Viewer = { id: string; email: string; fullName: string | null };
export type Entry = { community: Community; store: Store; member: CommunityMember | null; state: MemberState; staff: boolean; owner: boolean; readOnly: boolean };

/** Finds a community by its store's link and says how this person stands in it. Works for guests too. */
export async function look(slug: string, viewer: Viewer | null): Promise<Entry> {
  const [row] = await db.select({ community: communities, store: stores }).from(communities).innerJoin(stores, eq(communities.storeId, stores.id)).where(eq(stores.slug, slug));
  const owner = !!row && row.store.ownerId === viewer?.id;
  if (!row || (!owner && !row.community.publishedAt)) throw new HttpError(404, "Community not found", "not_found");
  const find = async () => (viewer ? (await db.select().from(communityMembers).where(and(eq(communityMembers.communityId, row.community.id), eq(communityMembers.userId, viewer.id))))[0] ?? null : null);
  let member = await find();
  if (viewer && !owner && stateOf(member) !== "active" && stateOf(member) !== "banned") {
    await claim(row.community.id, viewer);
    member = await find();
  }
  const state = stateOf(member);
  const teaching = await teachingFor(row.store.ownerId);
  const active = state === "active";
  return { ...row, member, state, owner: active && member!.role === "owner", staff: active && member!.role !== "member", readOnly: !teaching.allowed || row.store.heldAt !== null };
}

const WHY: Record<Exclude<MemberState, "active">, [message: string, code: string]> = {
  none: ["Join this community to see that", "not_member"],
  expired: ["Your access to this community has ended", "access_ended"],
  removed: ["You're no longer in this community", "not_member"],
  banned: ["You can't use this community", "banned"],
};

/**
 * Can this person use this community now? Throws if not. `write`: they're adding or changing something,
 * which stops for everyone when the creator's Pro has ended. `staff`, `owner`: only those people.
 */
export async function enter(slug: string, viewer: Viewer, need: { write?: boolean; staff?: boolean; owner?: boolean } = {}) {
  const entry = await look(slug, viewer);
  if (entry.state !== "active") throw new HttpError(403, ...WHY[entry.state]);
  if ((need.owner && !entry.owner) || (need.staff && !entry.staff)) throw new HttpError(403, `Only the ${need.owner ? "owner" : "owner and moderators"} can do that`, "not_allowed");
  if (need.write && entry.readOnly) throw new HttpError(403, "This community is read-only for now. You can still see everything in it.", "read_only");
  return { ...entry, member: entry.member! };
}
export type Inside = Awaited<ReturnType<typeof enter>>;

/** Everything this person belongs to, newest first, for their list of communities */
export async function membershipsOf(viewer: Viewer) {
  // Bought or invited before they signed up
  const unclaimed = await db
    .selectDistinct({ id: communityGrants.communityId })
    .from(communityGrants)
    .leftJoin(communityMembers, and(eq(communityMembers.communityId, communityGrants.communityId), eq(communityMembers.userId, viewer.id)))
    .where(and(eq(communityGrants.email, viewer.email), isNull(communityGrants.revokedAt), isNull(communityMembers.id)));
  for (const c of unclaimed) await claim(c.id, viewer);
  const rows = await db
    .select({
      name: communities.name, tagline: communities.tagline, coverUrl: communities.coverUrl, slug: stores.slug, storeName: stores.name, logoUrl: stores.logoUrl, member: communityMembers,
      unread: sql<number>`(select count(*) from community_notices n where n.member_id = "community_members"."id" and n.read_at is null)`.mapWith(Number),
    })
    .from(communityMembers)
    .innerJoin(communities, eq(communities.id, communityMembers.communityId))
    .innerJoin(stores, eq(stores.id, communities.storeId))
    .where(and(eq(communityMembers.userId, viewer.id), eq(communityMembers.status, "active"), or(isNotNull(communities.publishedAt), eq(communityMembers.role, "owner"))))
    .orderBy(desc(communityMembers.joinedAt));
  return rows.map(({ member, ...c }) => ({ ...c, role: member.role, state: stateOf(member) }));
}

/** This person's standing in the communities of these stores, for their courses. */
export async function membersIn(storeIds: string[], userId: string) {
  if (!storeIds.length) return new Map<string, CommunityMember>();
  const rows = await db
    .select({ storeId: communities.storeId, member: communityMembers })
    .from(communityMembers)
    .innerJoin(communities, eq(communities.id, communityMembers.communityId))
    .where(and(eq(communityMembers.userId, userId), inArray(communities.storeId, storeIds), isActive));
  return new Map(rows.map((r) => [r.storeId, r.member]));
}

export async function memberCount(communityId: string) {
  const [row] = await db.select({ n: count() }).from(communityMembers).where(and(eq(communityMembers.communityId, communityId), isActive));
  return row?.n ?? 0;
}
