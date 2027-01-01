// Posts, comments, likes and reports. Every function takes an Inside from enter() in membership.ts, so
// nothing here runs for someone who isn't in the community, and every query is held to that community.
import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
import { db } from "../db/index.js";
import {
  communities, communityCategories, communityComments, communityLikes, communityLog, communityMembers, communityPosts, communityReports,
  type Community, type CommunityMember,
} from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { groupBy } from "../lib/group.js";
import { levelNames, levelOf } from "../lib/levels.js";
import { takeTurns } from "../lib/limit.js";
import { BUCKETS, removeObjects, safeFileName, startUpload, storage } from "../lib/storage.js";
import { checkImage, checkStoredImage } from "./community.js";
import { isActive, type Inside, type Tx } from "./membership.js";
import { notify, sendSoon } from "./notices.js";
import { slowDown, type Limit } from "./rate-limits.js";

const PAGE = 15;
const COMMENTS = 20;
const MAX_PINNED = 3;
const LIMITS = {
  post: [{ name: "community:post", max: 5, seconds: 600 }, { name: "community:post:day", max: 40, seconds: 86_400 }],
  comment: [{ name: "community:comment", max: 20, seconds: 300 }, { name: "community:comment:day", max: 300, seconds: 86_400 }],
  like: [{ name: "community:like", max: 60, seconds: 60 }],
  report: [{ name: "community:report", max: 20, seconds: 3600 }],
  image: [{ name: "community:image", max: 20, seconds: 3600 }],
} satisfies Record<string, Limit[]>;

const gone = (what: string) => new HttpError(404, `${what} not found`, "not_found");

/** Invisible characters can disguise text, and a wall of empty lines pushes everyone else's posts away. It's shown as text, never as HTML. */
export const cleanText = (text: string) => text.replace(/\r\n?/g, "\n").replace(/(?!\n)\p{Cc}|[\u200B\u202A-\u202E\u2066-\u2069\uFEFF]/gu, "").replace(/\n{4,}/g, "\n\n\n").trim();

// ---------- Reading ----------

const author = { id: communityMembers.id, name: communityMembers.name, role: communityMembers.role, points: communityMembers.points };
const authorView = (a: { id: string; name: string; role: CommunityMember["role"]; points: number }, community: Community) => {
  const level = levelOf(a.points);
  return { id: a.id, name: a.name, role: a.role, level, levelName: levelNames(community.levelNames)[level - 1]! };
};

const postFields = (me: string) => ({
  id: communityPosts.id, title: communityPosts.title, body: communityPosts.body, imagePath: communityPosts.imagePath, announcement: communityPosts.announcement,
  pinned: sql<boolean>`${communityPosts.pinnedAt} is not null`, edited: sql<boolean>`${communityPosts.editedAt} is not null`, createdAt: communityPosts.createdAt,
  at: sql<string>`${communityPosts.createdAt}::text`, // to the microsecond, for the next page
  category: { id: communityCategories.id, name: communityCategories.name }, author,
  likes: sql<number>`(select count(*) from community_likes l where l.post_id = "community_posts"."id")`.mapWith(Number),
  liked: sql<boolean>`exists (select 1 from community_likes l where l.post_id = "community_posts"."id" and l.member_id = ${me})`,
  comments: sql<number>`(select count(*) from community_comments c where c.post_id = "community_posts"."id" and c.deleted_at is null)`.mapWith(Number),
});

const selectPosts = (me: string) =>
  db.select(postFields(me)).from(communityPosts)
    .innerJoin(communityMembers, eq(communityMembers.id, communityPosts.authorId))
    .leftJoin(communityCategories, eq(communityCategories.id, communityPosts.categoryId));
type PostRow = Awaited<ReturnType<typeof selectPosts>>[number];

/** Private pictures get a link that stops working within the hour */
async function pictures(paths: string[]) {
  if (!paths.length) return new Map<string, string>();
  const { data, error } = await storage().from(BUCKETS.files).createSignedUrls(paths, 3600);
  if (error || !data) {
    console.error(`[community] Couldn't sign pictures: ${error?.message}`);
    return new Map<string, string>();
  }
  return new Map(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])));
}

async function view(rows: PostRow[], { community, member }: Inside, full: boolean) {
  const urls = await pictures(rows.flatMap((r) => (r.imagePath ? [r.imagePath] : [])));
  return rows.map(({ imagePath, at: _, author: by, body, ...p }) => ({
    ...p, body: full || body.length <= 420 ? body : `${body.slice(0, 400).trimEnd()}…`, more: !full && body.length > 420,
    image: imagePath ? (urls.get(imagePath) ?? null) : null,
    author: authorView(by, community), mine: by.id === member.id,
  }));
}

const cursorOf = (row: { at: string; id: string }) => Buffer.from(`${row.at}|${row.id}`).toString("base64url");
function readCursor(cursor: string) {
  const [at, id] = Buffer.from(cursor, "base64url").toString().split("|");
  if (!at || !id || !/^[0-9a-f-]{36}$/.test(id) || !/^[\d :.+-]{10,40}$/.test(at)) throw new HttpError(400, "That page doesn't exist", "bad_cursor");
  return { at, id };
}

/** Newest first, a page at a time. Pinned posts are given apart, with the first page. */
export async function feed(inside: Inside, { category, cursor }: { category: string | null; cursor: string | null }) {
  const { community, member } = inside;
  const from = cursor ? readCursor(cursor) : null;
  const shown: SQL[] = [eq(communityPosts.communityId, community.id), isNull(communityPosts.deletedAt)];
  if (category) shown.push(eq(communityPosts.categoryId, category));
  const [rows, pinned] = await Promise.all([
    selectPosts(member.id)
      .where(and(...shown, isNull(communityPosts.pinnedAt), from ? sql`(${communityPosts.createdAt}, ${communityPosts.id}) < (${from.at}::timestamptz, ${from.id}::uuid)` : undefined))
      .orderBy(desc(communityPosts.createdAt), desc(communityPosts.id)).limit(PAGE + 1),
    from ? [] : selectPosts(member.id).where(and(...shown, isNotNull(communityPosts.pinnedAt))).orderBy(desc(communityPosts.pinnedAt)).limit(MAX_PINNED),
  ]);
  const page = rows.slice(0, PAGE);
  return { pinned: await view(pinned, inside, false), posts: await view(page, inside, false), next: rows.length > PAGE ? cursorOf(page.at(-1)!) : null };
}

async function livePost(on: typeof db | Tx, communityId: string, postId: string) {
  const [post] = await on.select().from(communityPosts).where(and(eq(communityPosts.id, postId), eq(communityPosts.communityId, communityId), isNull(communityPosts.deletedAt)));
  if (!post) throw gone("Post");
  return post;
}

export async function getPost(inside: Inside, postId: string) {
  const rows = await selectPosts(inside.member.id).where(and(eq(communityPosts.id, postId), eq(communityPosts.communityId, inside.community.id), isNull(communityPosts.deletedAt)));
  if (!rows.length) throw gone("Post");
  const [[post], comments] = await Promise.all([view(rows, inside, true), listComments(inside, postId, null)]);
  return { post: post!, comments };
}

/** Oldest first, a page at a time, each with its replies. A deleted one stays as a gap while it has replies. */
export async function listComments({ community, member }: Inside, postId: string, cursor: string | null) {
  await livePost(db, community.id, postId);
  const from = cursor ? readCursor(cursor) : null;
  const fields = {
    id: communityComments.id, parentId: communityComments.parentId, body: communityComments.body, deleted: sql<boolean>`${communityComments.deletedAt} is not null`, edited: sql<boolean>`${communityComments.editedAt} is not null`,
    createdAt: communityComments.createdAt, at: sql<string>`${communityComments.createdAt}::text`, author,
    likes: sql<number>`(select count(*) from community_likes l where l.comment_id = "community_comments"."id")`.mapWith(Number),
    liked: sql<boolean>`exists (select 1 from community_likes l where l.comment_id = "community_comments"."id" and l.member_id = ${member.id})`,
  };
  const select = () => db.select(fields).from(communityComments).innerJoin(communityMembers, eq(communityMembers.id, communityComments.authorId));
  const top = await select()
    .where(and(
      eq(communityComments.postId, postId), isNull(communityComments.parentId),
      sql`(${communityComments.deletedAt} is null or exists (select 1 from community_comments r where r.parent_id = "community_comments"."id" and r.deleted_at is null))`,
      from ? sql`(${communityComments.createdAt}, ${communityComments.id}) > (${from.at}::timestamptz, ${from.id}::uuid)` : undefined,
    ))
    .orderBy(asc(communityComments.createdAt), asc(communityComments.id)).limit(COMMENTS + 1);
  const page = top.slice(0, COMMENTS);
  const replies = page.length ? await select().where(and(inArray(communityComments.parentId, page.map((c) => c.id)), isNull(communityComments.deletedAt))).orderBy(asc(communityComments.createdAt)).limit(500) : [];
  type Row = (typeof top)[number];
  const show = ({ at: _, author: by, parentId: __, body, ...c }: Row) => ({ ...c, body: c.deleted ? "" : body, author: c.deleted ? null : authorView(by, community), mine: by.id === member.id });
  return { items: page.map((c) => ({ ...show(c), replies: replies.filter((r) => r.parentId === c.id).map(show) })), next: top.length > COMMENTS ? cursorOf(page.at(-1)!) : null };
}

// ---------- Writing ----------

const imageFolder = (communityId: string, memberId: string) => `community/${communityId}/${memberId}/`;

export async function startImageUpload({ community, member }: Inside, file: { fileName: string; sizeBytes: number; mimeType: string }) {
  checkImage(file.mimeType, file.sizeBytes);
  await slowDown(member.id, LIMITS.image);
  return startUpload(BUCKETS.files, `${imageFolder(community.id, member.id)}${randomUUID()}/${safeFileName(file.fileName)}`);
}

async function categoryFor({ community, staff }: Inside, id: string | null) {
  if (!id) return null;
  const [category] = await db.select().from(communityCategories).where(and(eq(communityCategories.id, id), eq(communityCategories.communityId, community.id)));
  if (!category) throw new HttpError(400, "Choose a category from the list", "bad_category");
  if (category.staffOnly && !staff) throw new HttpError(403, `Only the owner and moderators post in ${category.name}`, "staff_only");
  return category.id;
}

type PostInput = { title: string; body: string; categoryId: string | null; imagePath?: string | null | undefined; announcement: boolean };

export async function createPost(inside: Inside, input: PostInput) {
  const { community, member, staff } = inside;
  if (input.announcement && !staff) throw new HttpError(403, "Only the owner and moderators can announce something", "not_allowed");
  const categoryId = await categoryFor(inside, input.categoryId);
  const imagePath = input.imagePath ?? null;
  if (imagePath) await checkStoredImage(BUCKETS.files, imagePath, imageFolder(community.id, member.id));
  await slowDown(member.id, LIMITS.post);
  const { post, emailed } = await db.transaction(async (tx) => {
    const [post] = await tx.insert(communityPosts).values({ communityId: community.id, authorId: member.id, categoryId, title: input.title, body: input.body, imagePath, announcement: input.announcement }).returning();
    if (!input.announcement) return { post: post!, emailed: false };
    // Everyone sees it in the app. By email, one a day, so members don't switch them all off.
    const [first] = await tx.update(communities).set({ announcedAt: new Date() })
      .where(and(eq(communities.id, community.id), sql`(${communities.announcedAt} is null or ${communities.announcedAt} < now() - interval '20 hours')`)).returning();
    await tx.execute(sql`
      insert into community_notices (community_id, member_id, kind, text, post_id, email)
      select ${community.id}, m.id, 'announcement', ${`${member.name}: ${input.title}`}, ${post!.id}, case when ${Boolean(first)} and m.email_announcements then 'pending'::notice_email else 'none'::notice_email end
      from community_members m where m.community_id = ${community.id} and m.id <> ${member.id} and m.status = 'active' and (m.expires_at is null or m.expires_at > now())`);
    return { post: post!, emailed: Boolean(first) };
  });
  if (emailed) sendSoon();
  return { id: post.id, emailed };
}

export async function updatePost(inside: Inside, postId: string, input: PostInput) {
  const { community, member } = inside;
  const post = await livePost(db, community.id, postId);
  if (post.authorId !== member.id) throw new HttpError(403, "You can only edit your own posts", "not_allowed");
  const categoryId = input.categoryId === post.categoryId ? post.categoryId : await categoryFor(inside, input.categoryId);
  const imagePath = input.imagePath === undefined ? post.imagePath : input.imagePath;
  if (imagePath && imagePath !== post.imagePath) await checkStoredImage(BUCKETS.files, imagePath, imageFolder(community.id, member.id));
  await db.update(communityPosts).set({ title: input.title, body: input.body, categoryId, imagePath, editedAt: new Date() }).where(eq(communityPosts.id, postId));
  if (post.imagePath && post.imagePath !== imagePath) await removeObjects(BUCKETS.files, [post.imagePath]);
}

const log = (tx: Tx, { community, member }: Inside, action: string, targetName: string | null, details: string | null) =>
  tx.insert(communityLog).values({ communityId: community.id, actorName: member.name, action, targetName, details: details?.slice(0, 200) ?? null });

/** Closes the reports about something once it's been dealt with */
const settleReports = (tx: Tx, about: SQL, by: string, status: "actioned" | "dismissed") =>
  tx.update(communityReports).set({ status, resolvedBy: by, resolvedAt: new Date() }).where(and(about, eq(communityReports.status, "open"))).returning();

export async function deletePost(inside: Inside, postId: string) {
  const { community, member, staff } = inside;
  const post = await livePost(db, community.id, postId);
  const mine = post.authorId === member.id;
  if (!mine && !staff) throw new HttpError(403, "You can only delete your own posts", "not_allowed");
  await db.transaction(async (tx) => {
    await tx.update(communityPosts).set({ deletedAt: new Date(), pinnedAt: null }).where(eq(communityPosts.id, postId));
    await settleReports(tx, eq(communityReports.postId, postId), member.id, "actioned");
    if (mine) return;
    const [by] = await tx.select({ name: communityMembers.name }).from(communityMembers).where(eq(communityMembers.id, post.authorId));
    await log(tx, inside, "delete_post", by?.name ?? null, post.title);
  });
  if (post.imagePath) await removeObjects(BUCKETS.files, [post.imagePath]);
}

export async function pinPost(inside: Inside, postId: string, pinned: boolean) {
  const { community } = inside;
  await db.transaction(async (tx) => {
    await takeTurns(tx, `pins:${community.id}`);
    await livePost(tx, community.id, postId);
    if (pinned) {
      const [now] = await tx.select({ n: count() }).from(communityPosts).where(and(eq(communityPosts.communityId, community.id), isNotNull(communityPosts.pinnedAt), sql`${communityPosts.id} <> ${postId}`));
      if (now!.n >= MAX_PINNED) throw new HttpError(409, `You can pin ${MAX_PINNED} posts. Unpin one first.`, "too_many_pinned");
    }
    await tx.update(communityPosts).set({ pinnedAt: pinned ? new Date() : null }).where(eq(communityPosts.id, postId));
  });
}

const inThisCommunity = (communityId: string) => sql`exists (select 1 from community_posts p where p.id = ${communityComments.postId} and p.community_id = ${communityId} and p.deleted_at is null)`;
async function liveComment(on: typeof db | Tx, communityId: string, commentId: string) {
  const [comment] = await on.select().from(communityComments).where(and(eq(communityComments.id, commentId), isNull(communityComments.deletedAt), inThisCommunity(communityId)));
  if (!comment) throw gone("Comment");
  return comment;
}

export async function createComment(inside: Inside, postId: string, input: { body: string; parentId: string | null }) {
  const { community, member } = inside;
  const post = await livePost(db, community.id, postId);
  const parent = input.parentId ? await liveComment(db, community.id, input.parentId) : null;
  if (parent && (parent.postId !== postId || parent.parentId)) throw new HttpError(400, "Reply to the first comment instead", "one_level");
  await slowDown(member.id, LIMITS.comment);
  const id = await db.transaction(async (tx) => {
    const [comment] = await tx.insert(communityComments).values({ postId, parentId: parent?.id ?? null, authorId: member.id, body: input.body }).returning();
    // The person replied to hears about it, and so does the post's author, once if they're the same
    const tell = new Map<string, "reply" | "comment">([[post.authorId, "comment"]]);
    if (parent) tell.set(parent.authorId, "reply");
    tell.delete(member.id);
    const people = tell.size ? await tx.select().from(communityMembers).where(and(inArray(communityMembers.id, [...tell.keys()]), isActive)) : [];
    const about = post.title.length > 70 ? `${post.title.slice(0, 68)}…` : post.title;
    await notify(tx, people.map((p) => ({
      communityId: community.id, memberId: p.id, kind: tell.get(p.id)!, postId, commentId: comment!.id, email: p.emailReplies ? "pending" as const : "none" as const,
      text: tell.get(p.id) === "reply" ? `${member.name} replied to you in “${about}”` : `${member.name} commented on “${about}”`,
    })));
    return comment!.id;
  });
  sendSoon();
  return { id };
}

export async function updateComment({ community, member }: Inside, commentId: string, body: string) {
  const comment = await liveComment(db, community.id, commentId);
  if (comment.authorId !== member.id) throw new HttpError(403, "You can only edit your own comments", "not_allowed");
  await db.update(communityComments).set({ body, editedAt: new Date() }).where(eq(communityComments.id, commentId));
}

export async function deleteComment(inside: Inside, commentId: string) {
  const { community, member, staff } = inside;
  const comment = await liveComment(db, community.id, commentId);
  const mine = comment.authorId === member.id;
  if (!mine && !staff) throw new HttpError(403, "You can only delete your own comments", "not_allowed");
  await db.transaction(async (tx) => {
    await tx.update(communityComments).set({ deletedAt: new Date() }).where(eq(communityComments.id, commentId));
    await settleReports(tx, eq(communityReports.commentId, commentId), member.id, "actioned");
    if (mine) return;
    const [by] = await tx.select({ name: communityMembers.name }).from(communityMembers).where(eq(communityMembers.id, comment.authorId));
    await log(tx, inside, "delete_comment", by?.name ?? null, comment.body);
  });
}

// ---------- Likes and points ----------

/**
 * Likes something or takes the like back. The author gets a point for each like from someone else, and
 * loses it when the like goes. The like and the point change together, and only when a row really
 * changed, so pressing twice or sending it twice can't count twice.
 */
export async function setLike({ community, member }: Inside, target: { postId: string } | { commentId: string }, liked: boolean) {
  await slowDown(member.id, LIMITS.like);
  return db.transaction(async (tx) => {
    const isPost = "postId" in target;
    const thing = isPost ? await livePost(tx, community.id, target.postId) : await liveComment(tx, community.id, target.commentId);
    const about = isPost ? eq(communityLikes.postId, target.postId) : eq(communityLikes.commentId, target.commentId);
    const changed = liked
      ? await tx.insert(communityLikes).values({ communityId: community.id, memberId: member.id, authorId: thing.authorId, ...target }).onConflictDoNothing().returning()
      : await tx.delete(communityLikes).where(and(about, eq(communityLikes.memberId, member.id))).returning();
    if (changed.length && thing.authorId !== member.id) {
      const [author] = await tx.update(communityMembers).set({ points: sql`greatest(${communityMembers.points} + ${liked ? 1 : -1}, 0)` }).where(eq(communityMembers.id, thing.authorId)).returning();
      const level = levelOf(author!.points);
      if (liked && community.leaderboard && level > levelOf(author!.points - 1)) {
        // Said once per level, however often a like comes and goes
        await notify(tx, [{ communityId: community.id, memberId: author!.id, kind: "level", text: `You’ve reached level ${level}: ${levelNames(community.levelNames)[level - 1]}`, onceKey: `level:${author!.id}:${level}` }]);
      }
    }
    const [now] = await tx.select({ n: count() }).from(communityLikes).where(about);
    return { liked, likes: now!.n };
  });
}

// ---------- Reports ----------

export async function report({ community, member }: Inside, target: { postId: string } | { commentId: string }, reason: string) {
  const thing = "postId" in target ? await livePost(db, community.id, target.postId) : await liveComment(db, community.id, target.commentId);
  if (thing.authorId === member.id) throw new HttpError(400, "That's yours. You can delete it instead.", "own_content");
  await slowDown(member.id, LIMITS.report);
  await db.insert(communityReports).values({ communityId: community.id, reporterId: member.id, reason, ...target }).onConflictDoNothing();
}

/** What's waiting for the owner and moderators, one entry for each thing however many people reported it */
export async function reportQueue({ community }: Inside) {
  const rows = await db
    .select({
      postId: communityReports.postId, commentId: communityReports.commentId, reason: communityReports.reason, createdAt: communityReports.createdAt,
      post: { title: communityPosts.title, body: communityPosts.body, authorId: communityPosts.authorId },
      comment: { body: communityComments.body, postId: communityComments.postId, authorId: communityComments.authorId },
    })
    .from(communityReports)
    .leftJoin(communityPosts, eq(communityPosts.id, communityReports.postId))
    .leftJoin(communityComments, eq(communityComments.id, communityReports.commentId))
    .where(and(eq(communityReports.communityId, community.id), eq(communityReports.status, "open")))
    .orderBy(desc(communityReports.createdAt)).limit(200);
  const authors = [...new Set(rows.map((r) => (r.post ?? r.comment)!.authorId))];
  const people = authors.length ? await db.select({ ...author, status: communityMembers.status }).from(communityMembers).where(inArray(communityMembers.id, authors)) : [];
  return groupBy(rows, (r) => r.postId ?? r.commentId).map((same) => {
    const r = same[0]!;
    const by = people.find((p) => p.id === (r.post ?? r.comment)!.authorId)!;
    return {
      postId: r.postId ?? r.comment!.postId, commentId: r.commentId, title: r.post?.title ?? null, text: (r.post ?? r.comment)!.body.slice(0, 500),
      author: { id: by.id, name: by.name, role: by.role, status: by.status }, reasons: same.map((s) => s.reason), createdAt: r.createdAt,
    };
  });
}

export async function openReports(communityId: string) {
  const [row] = await db.select({ n: sql<number>`count(distinct coalesce(${communityReports.postId}, ${communityReports.commentId}))`.mapWith(Number) }).from(communityReports).where(and(eq(communityReports.communityId, communityId), eq(communityReports.status, "open")));
  return row?.n ?? 0;
}

/** There was nothing wrong with it: the reports go and it stays */
export async function dismissReports(inside: Inside, target: { postId: string } | { commentId: string }) {
  const about = "postId" in target ? eq(communityReports.postId, target.postId) : eq(communityReports.commentId, target.commentId);
  await db.transaction(async (tx) => {
    const closed = await settleReports(tx, and(about, eq(communityReports.communityId, inside.community.id))!, inside.member.id, "dismissed");
    if (closed.length) await log(tx, inside, "dismiss_report", null, closed[0]!.reason);
  });
}

