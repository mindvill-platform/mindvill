// Setting up a community and its front door: the owner's settings, the page anyone can see, joining, and
// each member's own choices. One community per store for now. Running one is part of Pro.
import { randomBytes, randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, gt, inArray, isNull, max, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import {
  communities, communityCategories, communityEvents, communityGrants, communityMembers, communityPosts, communityProducts, products, profiles, stores,
  type Community, type CommunityMember, type Store,
} from "../db/schema.js";
import { env } from "../env.js";
import { inBackground } from "../lib/background.js";
import { plainHtml, sendEmails } from "../lib/email.js";
import { HttpError } from "../lib/errors.js";
import { levelNames, standing } from "../lib/levels.js";
import { takeTurns } from "../lib/limit.js";
import { BUCKETS, COVER_MAX_BYTES, COVER_TYPES, removeObjects, safeFileName, startUpload, storage, storedObject } from "../lib/storage.js";
import { comeBack, grant, grantPastBuyers, look, memberCount, stateOf, type Inside, type Viewer } from "./membership.js";
import { unreadCount } from "./notices.js";
import { slowDown } from "./rate-limits.js";
import { requireTeaching, teachingFor } from "./teaching.js";

const FIRST_CATEGORIES = [{ name: "Announcements", staffOnly: true }, { name: "General" }, { name: "Questions" }, { name: "Wins" }];
const MAX_CATEGORIES = 12;
const INVITES_A_DAY = 200;

async function ownStore(ownerId: string): Promise<Store> {
  const [store] = await db.select().from(stores).where(eq(stores.ownerId, ownerId));
  if (!store) throw new HttpError(409, "Create your store first", "no_store");
  return store;
}

async function own(ownerId: string): Promise<{ store: Store; community: Community }> {
  const store = await ownStore(ownerId);
  const [community] = await db.select().from(communities).where(eq(communities.storeId, store.id));
  if (!community) throw new HttpError(404, "You don't have a community yet", "no_community");
  return { store, community };
}

/** Changing anything needs Pro; looking never does. */
async function change(ownerId: string) {
  const found = await own(ownerId);
  await requirePro(ownerId);
  return found;
}

async function requirePro(ownerId: string) {
  await requireTeaching(ownerId).catch((error: HttpError) => {
    throw new HttpError(403, error.message.startsWith("Your Pro") ? "Your Pro plan has ended, so your community is read-only. Go Pro again to carry on." : "Running a community is part of Pro", "pro_required");
  });
}

// ---------- The owner's settings ----------

/** Everything the settings page shows, and what's left to do in a new community */
export async function ownerView(ownerId: string) {
  const store = await ownStore(ownerId);
  const teaching = await teachingFor(ownerId);
  const [community] = await db.select().from(communities).where(eq(communities.storeId, store.id));
  if (!community) return { teaching, slug: store.slug, community: null };
  const [chosen, categories, members, [posts], [events], [courses], waiting] = await Promise.all([
    db.select({ id: products.id, title: products.title, status: products.status, accessDays: communityProducts.accessDays, includePast: communityProducts.includePast })
      .from(communityProducts).innerJoin(products, eq(products.id, communityProducts.productId)).where(eq(communityProducts.communityId, community.id)).orderBy(asc(communityProducts.createdAt)),
    db.select({ id: communityCategories.id, name: communityCategories.name, staffOnly: communityCategories.staffOnly }).from(communityCategories).where(eq(communityCategories.communityId, community.id)).orderBy(asc(communityCategories.position)),
    memberCount(community.id),
    db.select({ n: count() }).from(communityPosts).where(and(eq(communityPosts.communityId, community.id), isNull(communityPosts.deletedAt))),
    db.select({ n: count() }).from(communityEvents).where(eq(communityEvents.communityId, community.id)),
    db.select({ n: count() }).from(products).where(and(eq(products.storeId, store.id), eq(products.kind, "course"), eq(products.status, "published"))),
    // Invited people who haven't come in yet. Only the owner sees these, and typed them in the first place.
    db.select({ id: communityGrants.id, email: communityGrants.email }).from(communityGrants)
      .leftJoin(profiles, eq(profiles.email, communityGrants.email))
      .leftJoin(communityMembers, and(eq(communityMembers.userId, profiles.id), eq(communityMembers.communityId, community.id)))
      .where(and(eq(communityGrants.communityId, community.id), eq(communityGrants.kind, "invite"), isNull(communityGrants.revokedAt), isNull(communityMembers.id)))
      .orderBy(desc(communityGrants.startsAt)).limit(100),
  ]);
  const { levelNames: own_, storeId: _, ...rest } = community;
  return {
    teaching, slug: store.slug,
    community: { ...rest, levelNames: levelNames(own_), products: chosen, categories, waiting, members, counts: { posts: posts!.n, events: events!.n, courses: courses!.n } },
  };
}

export async function createCommunity(ownerId: string, input: { name: string; tagline: string | null; access: Community["access"] }) {
  const store = await ownStore(ownerId);
  await requirePro(ownerId);
  if (store.heldAt) throw new HttpError(403, "Your store is on hold, so you can't open a community yet", "store_held");
  const [person] = await db.select({ name: profiles.fullName }).from(profiles).where(eq(profiles.id, ownerId));
  return db.transaction(async (tx) => {
    const [community] = await tx.insert(communities).values({ ...input, storeId: store.id }).onConflictDoNothing().returning();
    if (!community) throw new HttpError(409, "You already have a community", "has_community");
    await tx.insert(communityMembers).values({ communityId: community.id, userId: ownerId, role: "owner", name: (person?.name || store.name).slice(0, 60), unsubscribeToken: randomBytes(24).toString("base64url") });
    await tx.insert(communityCategories).values(FIRST_CATEGORIES.map((c, i) => ({ ...c, communityId: community.id, position: i + 1 })));
    return community;
  });
}

type Changes = { name?: string | undefined; tagline?: string | null | undefined; about?: string | null | undefined; access?: Community["access"] | undefined; leaderboard?: boolean | undefined; levelNames?: string[] | undefined; published?: boolean | undefined };

export async function updateCommunity(ownerId: string, { published, ...changes }: Changes) {
  const { store, community } = await change(ownerId);
  const access = changes.access ?? community.access;
  const open = published ?? community.publishedAt !== null;
  if (open && access === "product") {
    const [any] = await db.select({ id: communityProducts.productId }).from(communityProducts).where(eq(communityProducts.communityId, community.id)).limit(1);
    if (!any) throw new HttpError(400, "Choose at least one product that lets people in, or make it free to join", "no_products");
  }
  if (published && store.heldAt) throw new HttpError(403, "Your store is on hold, so your community can't open yet", "store_held");
  const set = { ...Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined)), ...(published === undefined ? {} : { publishedAt: published ? (community.publishedAt ?? new Date()) : null }) };
  if (Object.keys(set).length) await db.update(communities).set(set).where(eq(communities.id, community.id));
}

/** The products that let their buyers in. People who are already in keep their time when one is taken off the list. */
export async function setProducts(ownerId: string, chosen: { productId: string; accessDays: number | null }[]) {
  const { store, community } = await change(ownerId);
  const ids = chosen.map((c) => c.productId);
  const theirs = ids.length ? await db.select({ id: products.id }).from(products).where(and(eq(products.storeId, store.id), inArray(products.id, ids))) : [];
  if (theirs.length !== new Set(ids).size) throw new HttpError(404, "Product not found", "not_found");
  if (!ids.length && community.publishedAt && community.access === "product") throw new HttpError(400, "Keep at least one product, or make it free to join", "no_products");
  await db.transaction(async (tx) => {
    const before = await tx.select().from(communityProducts).where(eq(communityProducts.communityId, community.id)).for("update");
    const gone = before.filter((b) => !ids.includes(b.productId)).map((b) => b.productId);
    if (gone.length) await tx.delete(communityProducts).where(and(eq(communityProducts.communityId, community.id), inArray(communityProducts.productId, gone)));
    for (const c of chosen) await tx.insert(communityProducts).values({ communityId: community.id, ...c }).onConflictDoUpdate({ target: [communityProducts.communityId, communityProducts.productId], set: { accessDays: c.accessDays } });
  });
}

const link = (store: Store) => `${env.siteUrl}/community/${store.slug}`;

function welcomeEmails(emails: string[], store: Store, community: Community, bought: boolean) {
  inBackground("community invitations", () => sendEmails(emails.map((to) => {
    const text = [
      "Hi,",
      bought ? `${store.name} has opened ${community.name}, a private community, and what you bought from them comes with a place in it.` : `${store.name} has invited you to ${community.name}, a private community on ${env.brandName}.`,
      `Come in here: ${link(store)}`,
      `Log in or sign up with ${to} so we know it's you. It's free.`,
      bought ? "" : `Not expecting this? Ignore it and nothing happens.`,
    ].filter(Boolean).join("\n\n");
    return { to, subject: `Your place in ${community.name}`, text, html: plainHtml(text) };
  })));
}

/** Lets in people who bought a product before it came with the community */
export async function addPastBuyers(ownerId: string, productId: string) {
  const { store, community } = await change(ownerId);
  if (!community.publishedAt) throw new HttpError(409, "Open your community first, so they have somewhere to go", "not_open");
  const [listed] = await db.select().from(communityProducts).where(and(eq(communityProducts.communityId, community.id), eq(communityProducts.productId, productId)));
  if (!listed) throw new HttpError(404, "Add that product to your community first", "not_found");
  const emails = await grantPastBuyers(community.id, productId);
  welcomeEmails(emails, store, community, true);
  return { added: emails.length };
}

export async function invite(ownerId: string, emails: string[]) {
  const { store, community } = await change(ownerId);
  if (!community.publishedAt) throw new HttpError(409, "Open your community first, so they have somewhere to go", "not_open");
  const people = [...new Set(emails)];
  const invited = await db.transaction(async (tx) => {
    await takeTurns(tx, `invites:${community.id}`);
    const [today] = await tx.select({ n: count() }).from(communityGrants).where(and(eq(communityGrants.communityId, community.id), eq(communityGrants.kind, "invite"), gt(communityGrants.startsAt, new Date(Date.now() - 86_400_000))));
    if ((today?.n ?? 0) + people.length > INVITES_A_DAY) throw new HttpError(429, `You can invite ${INVITES_A_DAY} people a day. Try the rest tomorrow.`, "too_many_invites");
    const already = await tx.select({ email: communityGrants.email }).from(communityGrants).where(and(eq(communityGrants.communityId, community.id), inArray(communityGrants.email, people), eq(communityGrants.kind, "invite"), isNull(communityGrants.revokedAt)));
    const banned = await tx.select({ email: profiles.email }).from(communityMembers).innerJoin(profiles, eq(profiles.id, communityMembers.userId))
      .where(and(eq(communityMembers.communityId, community.id), eq(communityMembers.status, "banned"), inArray(profiles.email, people)));
    const skip = new Set([...already, ...banned].map((r) => r.email));
    return people.filter((e) => !skip.has(e));
  });
  for (let i = 0; i < invited.length; i += 10) await Promise.all(invited.slice(i, i + 10).map((email) => grant(community.id, email, "invite")));
  welcomeEmails(invited, store, community, false);
  return { invited: invited.length, already: people.length - invited.length };
}

/** Takes back an invitation nobody has used yet */
export async function cancelInvite(ownerId: string, grantId: string) {
  const { community } = await own(ownerId);
  await db.update(communityGrants).set({ revokedAt: new Date(), revokedFor: "removed" }).where(and(eq(communityGrants.id, grantId), eq(communityGrants.communityId, community.id), eq(communityGrants.kind, "invite")));
}

// ---------- Categories ----------

export async function addCategory(ownerId: string, input: { name: string; staffOnly: boolean }) {
  const { community } = await change(ownerId);
  await db.transaction(async (tx) => {
    await takeTurns(tx, `categories:${community.id}`);
    const [now] = await tx.select({ n: count(), last: max(communityCategories.position) }).from(communityCategories).where(eq(communityCategories.communityId, community.id));
    if (now!.n >= MAX_CATEGORIES) throw new HttpError(400, `Use up to ${MAX_CATEGORIES} categories`, "too_many_categories");
    await tx.insert(communityCategories).values({ ...input, communityId: community.id, position: (now!.last ?? 0) + 1 });
  });
}

const category = (community: Community, id: string) => and(eq(communityCategories.id, id), eq(communityCategories.communityId, community.id));

export async function updateCategory(ownerId: string, id: string, input: { name: string; staffOnly: boolean }) {
  const { community } = await change(ownerId);
  const updated = await db.update(communityCategories).set(input).where(category(community, id)).returning();
  if (!updated.length) throw new HttpError(404, "Category not found", "not_found");
}

/** Its posts stay in the feed, without a category */
export async function deleteCategory(ownerId: string, id: string) {
  const { community } = await change(ownerId);
  await db.delete(communityCategories).where(category(community, id));
}

// ---------- Cover ----------
const coverFolder = (store: Store) => `${store.id}/community/`;

export async function startCoverUpload(ownerId: string, file: { fileName: string; sizeBytes: number; mimeType: string }) {
  const { store } = await change(ownerId);
  checkImage(file.mimeType, file.sizeBytes);
  return startUpload(BUCKETS.covers, `${coverFolder(store)}${randomUUID()}/${safeFileName(file.fileName)}`);
}

export function checkImage(type: string | undefined, size: number | undefined) {
  if (!type || !COVER_TYPES.includes(type)) throw new HttpError(400, "Use a JPG, PNG or WebP image", "image_type");
  if (!size || size > COVER_MAX_BYTES) throw new HttpError(400, "Images can be up to 5 MB", "image_too_large");
}

/** Checks what really landed in storage, and clears it away if it isn't an image we take */
export async function checkStoredImage(bucket: string, path: string, folder: string) {
  if (!path.startsWith(folder) || path.includes("..")) throw new HttpError(400, "That upload doesn't belong here", "bad_path");
  const info = await storedObject(bucket, path);
  try {
    checkImage(info.contentType ?? info.metadata?.mimetype, info.size ?? info.metadata?.size);
  } catch (error) {
    await removeObjects(bucket, [path]);
    throw error;
  }
}

export async function setCover(ownerId: string, path: string | null) {
  const { store, community } = await change(ownerId);
  if (path) await checkStoredImage(BUCKETS.covers, path, coverFolder(store));
  const bucket = storage().from(BUCKETS.covers);
  const coverUrl = path ? bucket.getPublicUrl(path).data.publicUrl : null;
  await db.update(communities).set({ coverUrl }).where(eq(communities.id, community.id));
  const root = bucket.getPublicUrl("").data.publicUrl;
  if (community.coverUrl && community.coverUrl !== coverUrl && community.coverUrl.startsWith(root)) {
    await removeObjects(BUCKETS.covers, [decodeURIComponent(community.coverUrl.slice(root.length)).replace(/^\/+/, "")]);
  }
}

// ---------- The front door ----------

/** What anyone can see, with how this person stands. Never who the members are. */
export async function frontDoor(slug: string, viewer: Viewer | null) {
  const { community, store, member, state, staff, owner, readOnly } = await look(slug, viewer);
  const [members, ways, [courses], categories, unread] = await Promise.all([
    memberCount(community.id),
    community.access === "product"
      ? db.select({ title: products.title, slug: products.slug, price: products.price, coverImageUrl: products.coverImageUrl, accessDays: communityProducts.accessDays }).from(communityProducts)
        .innerJoin(products, and(eq(products.id, communityProducts.productId), eq(products.status, "published"), isNull(products.blockedAt))).where(eq(communityProducts.communityId, community.id)).orderBy(asc(products.price))
      : [],
    db.select({ n: count() }).from(products).where(and(eq(products.storeId, store.id), eq(products.kind, "course"), eq(products.status, "published"), isNull(products.blockedAt), sql`${products.courseAccess} <> 'private'`)),
    state === "active" ? db.select({ id: communityCategories.id, name: communityCategories.name, staffOnly: communityCategories.staffOnly }).from(communityCategories).where(eq(communityCategories.communityId, community.id)).orderBy(asc(communityCategories.position)) : [],
    state === "active" ? unreadCount(member!.id) : 0,
  ]);
  return {
    community: {
      name: community.name, tagline: community.tagline, about: community.about, coverUrl: community.coverUrl, access: community.access, leaderboard: community.leaderboard,
      published: community.publishedAt !== null, members, courses: courses!.n, products: ways, categories,
    },
    store: { name: store.name, slug: store.slug, logoUrl: store.logoUrl },
    state, readOnly, staff, owner, signedIn: viewer !== null,
    me: member && state === "active" ? { ...meView(community, member), unread } : null,
    expiredAt: state === "expired" ? member!.expiresAt : null,
  };
}

export function meView(community: Community, member: CommunityMember) {
  const { id, name, role, joinedAt, expiresAt, emailReplies, emailAnnouncements, emailEvents } = member;
  return { id, name, role, joinedAt, expiresAt, emailReplies, emailAnnouncements, emailEvents, standing: standing(member.points, community.levelNames) };
}

export async function join(slug: string, viewer: Viewer, name: string) {
  const { community, state, member, readOnly } = await look(slug, viewer);
  if (state === "banned") throw new HttpError(403, "You can't join this community", "banned");
  const returned = state === "removed" && (await comeBack(community.id, viewer));
  if (state !== "active" && !returned) {
    if (community.access !== "free") throw new HttpError(403, "You get into this community by buying one of the products that come with it", "purchase_needed");
    if (readOnly) throw new HttpError(409, "This community isn't taking new members right now", "closed");
    await slowDown(viewer.id, [{ name: "community:join", max: 10, seconds: 3600 }]);
    await grant(community.id, viewer.email, "free");
  }
  const [now] = member && state === "active" ? [member] : await db.select().from(communityMembers).where(and(eq(communityMembers.communityId, community.id), eq(communityMembers.userId, viewer.id)));
  if (stateOf(now) !== "active") throw new HttpError(409, "That didn't work. Please try again.", "conflict");
  await db.update(communityMembers).set({ name }).where(eq(communityMembers.id, now!.id));
}

export async function updateMe({ member }: Inside, changes: { name?: string | undefined; emailReplies?: boolean | undefined; emailAnnouncements?: boolean | undefined; emailEvents?: boolean | undefined }) {
  const set = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
  if (Object.keys(set).length) await db.update(communityMembers).set(set).where(eq(communityMembers.id, member.id));
}

/** Leaving a free community. Their posts stay. Coming back is one click, or for a paid one, the same purchase. */
export async function leave({ member }: Inside) {
  if (member.role === "owner") throw new HttpError(409, "It's your community, so you can't leave it. You can close it in its settings.", "is_owner");
  await db.transaction(async (tx) => {
    await tx.update(communityMembers).set({ status: "removed", role: "member" }).where(eq(communityMembers.id, member.id));
    await tx.update(communityGrants).set({ revokedAt: new Date(), revokedFor: "removed" }).where(and(
      eq(communityGrants.communityId, member.communityId), inArray(communityGrants.kind, ["free", "invite"]), isNull(communityGrants.revokedAt),
      eq(communityGrants.email, sql`(select email from profiles where id = ${member.userId})`),
    ));
  });
}
