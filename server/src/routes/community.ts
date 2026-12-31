import { Router, type Request, type RequestHandler } from "express";
import { z } from "zod";
import { getAuth, optionalAuth, requireAuth } from "../middleware/auth.js";
import { HttpError } from "../lib/errors.js";
import {
  addCategory, addPastBuyers, cancelInvite, createCommunity, deleteCategory, frontDoor, invite, join, leave, meView, ownerView, setCover, setProducts, startCoverUpload,
  updateCategory, updateCommunity, updateMe,
} from "../services/community.js";
import { cancelEvent, createEvent, listEvents, meetingLink, setGoing, updateEvent } from "../services/events.js";
import {
  cleanText, createComment, createPost, deleteComment, deletePost, dismissReports, feed, getPost, listComments, openReports, pinPost, report, reportQueue, setLike,
  startImageUpload, updateComment, updatePost,
} from "../services/feed.js";
import { classroom } from "../services/learning.js";
import { enter, membershipsOf } from "../services/membership.js";
import { emailChoices, jobsNowAndThen, listNotices, markAllRead, setEmailChoices } from "../services/notices.js";
import { leaderboard, listMembers, MEMBER_FILTERS, moderate, moderationLog, PERIODS } from "../services/people.js";
import { getOrCreateProfile } from "../services/profiles.js";

const noStore: RequestHandler = (_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
};
export const communityRouter = Router();
communityRouter.use(noStore);

const viewer = (req: Request) => getOrCreateProfile(getAuth(req));

function id(value: unknown, what = "That") {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw new HttpError(404, `${what} wasn't found`, "not_found");
  return parsed.data;
}
function slug(req: Request) {
  const parsed = z.string().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80).safeParse(req.params.slug);
  if (!parsed.success) throw new HttpError(404, "Community not found", "not_found");
  return parsed.data;
}
/** The one way in: every route below that isn't the owner's settings or the front door starts with this */
const inside = async (req: Request, need?: Parameters<typeof enter>[2]) => enter(slug(req), await viewer(req), need);

const text = (max: number, min = 0) => z.string().max(max * 2).transform(cleanText).pipe(z.string().min(min, min === 1 ? "Write something first" : `Use at least ${min} characters`).max(max, `Use ${max.toLocaleString("en-NG")} characters or fewer`));
const optionalText = (max: number) => text(max).nullish().transform((v) => v || null);
const memberName = text(60, 2);
const upload = z.object({ fileName: z.string().trim().min(1).max(200), sizeBytes: z.number().int().positive(), mimeType: z.string().max(200) });

// ---------- Mine ----------
communityRouter.get("/", requireAuth, async (req, res) => {
  res.json({ communities: await membershipsOf(await viewer(req)) });
});

// ---------- The owner's settings: /my-community ----------
export const manageRouter = Router();
manageRouter.use(noStore, requireAuth);

const ownerId = async (req: Request) => (await viewer(req)).id;

const basics = z.object({ name: text(60, 3), tagline: optionalText(140), access: z.enum(["free", "product"]) });

manageRouter.get("/", async (req, res) => {
  res.json(await ownerView(await ownerId(req)));
});
manageRouter.post("/", async (req, res) => {
  await createCommunity(await ownerId(req), basics.parse(req.body ?? {}));
  res.status(201).json(await ownerView(await ownerId(req)));
});
manageRouter.patch("/", async (req, res) => {
  const changes = basics.extend({ about: optionalText(4000), leaderboard: z.boolean(), levelNames: z.array(text(30)).length(9), published: z.boolean() }).partial().strict().parse(req.body ?? {});
  // optionalText turns a missing value into null, so only take what was really sent
  const sent = Object.fromEntries(Object.entries(changes).filter(([k]) => k in (req.body as object)));
  await updateCommunity(await ownerId(req), sent);
  res.json(await ownerView(await ownerId(req)));
});
manageRouter.put("/products", async (req, res) => {
  const { products } = z.object({ products: z.array(z.object({ productId: z.uuid(), accessDays: z.number().int().min(1, "Use at least 1 day").max(3650, "Use 3,650 days or fewer").nullable() })).max(50) }).parse(req.body ?? {});
  await setProducts(await ownerId(req), products);
  res.json({ ok: true });
});
manageRouter.post("/products/:id/past-buyers", async (req, res) => {
  res.json(await addPastBuyers(await ownerId(req), id(req.params.id, "Product")));
});
manageRouter.post("/invites", async (req, res) => {
  const { emails } = z.object({ emails: z.array(z.string().trim().toLowerCase().pipe(z.email("One of those isn't an email address"))).min(1, "Add at least one email").max(50, "Invite up to 50 people at a time") }).parse(req.body ?? {});
  res.json(await invite(await ownerId(req), emails));
});
manageRouter.delete("/invites/:id", async (req, res) => {
  await cancelInvite(await ownerId(req), id(req.params.id));
  res.status(204).end();
});
const category = z.object({ name: text(30, 2), staffOnly: z.boolean().default(false) });
manageRouter.post("/categories", async (req, res) => {
  await addCategory(await ownerId(req), category.parse(req.body ?? {}));
  res.status(201).json({ ok: true });
});
manageRouter.put("/categories/:id", async (req, res) => {
  await updateCategory(await ownerId(req), id(req.params.id), category.parse(req.body ?? {}));
  res.json({ ok: true });
});
manageRouter.delete("/categories/:id", async (req, res) => {
  await deleteCategory(await ownerId(req), id(req.params.id));
  res.status(204).end();
});
manageRouter.post("/cover/upload", async (req, res) => {
  res.status(201).json({ upload: await startCoverUpload(await ownerId(req), upload.parse(req.body ?? {})) });
});
manageRouter.put("/cover", async (req, res) => {
  await setCover(await ownerId(req), z.object({ path: z.string().min(1).max(500).nullable() }).parse(req.body ?? {}).path);
  res.json({ ok: true });
});

// ---------- One community: /community/:slug ----------
communityRouter.get("/:slug", optionalAuth, async (req, res) => {
  jobsNowAndThen();
  res.json(await frontDoor(slug(req), req.auth ? await viewer(req) : null));
});

const c = Router({ mergeParams: true });
communityRouter.use("/:slug", requireAuth, c);

c.post("/join", async (req, res) => {
  await join(slug(req), await viewer(req), z.object({ name: memberName }).parse(req.body ?? {}).name);
  res.json({ ok: true });
});
c.post("/leave", async (req, res) => {
  await leave(await inside(req));
  res.json({ ok: true });
});
c.patch("/me", async (req, res) => {
  const changes = z.object({ name: memberName, emailReplies: z.boolean(), emailAnnouncements: z.boolean(), emailEvents: z.boolean() }).partial().strict().parse(req.body ?? {});
  await updateMe(await inside(req), changes);
  const now = await inside(req);
  res.json({ me: meView(now.community, now.member) });
});

// Posts
const post = z.object({ title: text(120, 3), body: text(10_000), categoryId: z.uuid().nullable().default(null), imagePath: z.string().min(1).max(500).nullable().optional(), announcement: z.boolean().default(false) });
const cursor = z.string().max(200).nullish().transform((v) => v || null);

c.get("/posts", async (req, res) => {
  const query = z.object({ category: z.uuid().nullish().transform((v) => v ?? null), cursor }).parse(req.query);
  res.json(await feed(await inside(req), query));
});
c.post("/posts", async (req, res) => {
  const here = await inside(req, { write: true });
  res.status(201).json(await createPost(here, post.parse(req.body ?? {})));
});
c.post("/images", async (req, res) => {
  const here = await inside(req, { write: true });
  res.status(201).json({ upload: await startImageUpload(here, upload.parse(req.body ?? {})) });
});
c.get("/posts/:id", async (req, res) => {
  res.json(await getPost(await inside(req), id(req.params.id, "That post")));
});
c.put("/posts/:id", async (req, res) => {
  await updatePost(await inside(req, { write: true }), id(req.params.id, "That post"), post.parse(req.body ?? {}));
  res.json({ ok: true });
});
// Deleting works in a read-only community too: people can always take back what they wrote
c.delete("/posts/:id", async (req, res) => {
  await deletePost(await inside(req), id(req.params.id, "That post"));
  res.status(204).end();
});
c.put("/posts/:id/pin", async (req, res) => {
  await pinPost(await inside(req, { write: true, staff: true }), id(req.params.id, "That post"), z.object({ pinned: z.boolean() }).parse(req.body ?? {}).pinned);
  res.json({ ok: true });
});
const like = z.object({ liked: z.boolean() });
c.put("/posts/:id/like", async (req, res) => {
  res.json(await setLike(await inside(req, { write: true }), { postId: id(req.params.id, "That post") }, like.parse(req.body ?? {}).liked));
});

// Comments
c.get("/posts/:id/comments", async (req, res) => {
  res.json(await listComments(await inside(req), id(req.params.id, "That post"), cursor.parse(req.query.cursor)));
});
c.post("/posts/:id/comments", async (req, res) => {
  const here = await inside(req, { write: true });
  res.status(201).json(await createComment(here, id(req.params.id, "That post"), z.object({ body: text(3000, 1), parentId: z.uuid().nullable().default(null) }).parse(req.body ?? {})));
});
c.put("/comments/:id", async (req, res) => {
  await updateComment(await inside(req, { write: true }), id(req.params.id, "That comment"), z.object({ body: text(3000, 1) }).parse(req.body ?? {}).body);
  res.json({ ok: true });
});
c.delete("/comments/:id", async (req, res) => {
  await deleteComment(await inside(req), id(req.params.id, "That comment"));
  res.status(204).end();
});
c.put("/comments/:id/like", async (req, res) => {
  res.json(await setLike(await inside(req, { write: true }), { commentId: id(req.params.id, "That comment") }, like.parse(req.body ?? {}).liked));
});

// Reports and moderation
const target = z.union([z.object({ postId: z.uuid() }).strict(), z.object({ commentId: z.uuid() }).strict()]);
c.post("/reports", async (req, res) => {
  const { reason, ...about } = z.object({ reason: text(500, 3) }).loose().parse(req.body ?? {});
  await report(await inside(req), target.parse(about), reason);
  res.status(201).json({ ok: true });
});
c.get("/moderation", async (req, res) => {
  const here = await inside(req, { staff: true });
  const [reports, log] = await Promise.all([reportQueue(here), moderationLog(here)]);
  res.json({ reports, log });
});
c.get("/moderation/count", async (req, res) => {
  res.json({ open: await openReports((await inside(req, { staff: true })).community.id) });
});
c.post("/moderation/dismiss", async (req, res) => {
  await dismissReports(await inside(req, { staff: true }), target.parse(req.body ?? {}));
  res.json({ ok: true });
});

// Members
c.get("/members", async (req, res) => {
  const query = z.object({ search: z.string().trim().max(60).default(""), filter: z.enum(MEMBER_FILTERS).default("active"), page: z.coerce.number().int().min(0).max(5000).default(0) }).parse(req.query);
  res.json(await listMembers(await inside(req), query));
});
c.post("/members/:id/:action", async (req, res) => {
  const action = z.enum(["remove", "ban", "unban", "promote", "demote"]).safeParse(req.params.action);
  if (!action.success) throw new HttpError(404, "Not found", "not_found");
  await moderate(await inside(req, { staff: true }), id(req.params.id, "That member"), action.data);
  res.json({ ok: true });
});
c.get("/leaderboard", async (req, res) => {
  const period = z.enum(Object.keys(PERIODS) as [keyof typeof PERIODS]).default("7d").parse(req.query.period);
  res.json(await leaderboard(await inside(req), period));
});

// Notifications
c.get("/notices", async (req, res) => {
  res.json(await listNotices((await inside(req)).member));
});
c.post("/notices/read", async (req, res) => {
  await markAllRead((await inside(req)).member);
  res.json({ ok: true });
});

// Events
const event = z
  .object({
    title: text(120, 3), description: optionalText(3000), weekly: z.boolean().default(false),
    link: z.string().trim().max(500).nullish().transform((v) => v || null),
    startsAt: z.iso.datetime({ offset: true, error: "Choose when it starts" }).transform((v) => new Date(v)),
    endsAt: z.iso.datetime({ offset: true, error: "Choose when it ends" }).transform((v) => new Date(v)),
  })
  .superRefine((v, ctx) => {
    if (v.link && !meetingLink(v.link)) ctx.addIssue({ code: "custom", path: ["link"], message: "Paste a Zoom, Google Meet or Teams link, starting with https://" });
    if (v.endsAt <= v.startsAt) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "It has to end after it starts" });
    else if (v.endsAt.getTime() - v.startsAt.getTime() > 86_400_000) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Keep it under 24 hours" });
    if (v.startsAt.getTime() > Date.now() + 366 * 86_400_000) ctx.addIssue({ code: "custom", path: ["startsAt"], message: "Choose a day within the next year" });
  })
  .transform((v) => ({ ...v, link: v.link && meetingLink(v.link) }));
const notOver = (e: { endsAt: Date; weekly: boolean }) => {
  if (!e.weekly && e.endsAt <= new Date()) throw new HttpError(400, "That time has already passed", "in_the_past");
};

c.get("/events", async (req, res) => {
  res.json(await listEvents(await inside(req)));
});
c.post("/events", async (req, res) => {
  const here = await inside(req, { write: true, staff: true });
  const input = event.parse(req.body ?? {});
  notOver(input);
  res.status(201).json(await createEvent(here, input));
});
c.put("/events/:id", async (req, res) => {
  const here = await inside(req, { write: true, staff: true });
  const input = event.parse(req.body ?? {});
  notOver(input);
  await updateEvent(here, id(req.params.id, "That event"), input);
  res.json({ ok: true });
});
c.delete("/events/:id", async (req, res) => {
  await cancelEvent(await inside(req, { staff: true }), id(req.params.id, "That event"));
  res.status(204).end();
});
c.put("/events/:id/going", async (req, res) => {
  await setGoing(await inside(req, { write: true }), id(req.params.id, "That event"), z.object({ going: z.boolean() }).parse(req.body ?? {}).going);
  res.json({ ok: true });
});

// Classroom
c.get("/courses", async (req, res) => {
  const here = await inside(req);
  res.json({ courses: await classroom(here.store, await viewer(req)) });
});

// ---------- From the link in an email, no sign-in: /unsubscribe/:token ----------
export const unsubscribeRouter = Router();
unsubscribeRouter.use(noStore);
const token = (req: Request) => {
  const parsed = z.string().regex(/^[\w-]{32}$/).safeParse(req.params.token);
  if (!parsed.success) throw new HttpError(404, "This link isn't valid", "not_found");
  return parsed.data;
};
unsubscribeRouter.get("/:token", async (req, res) => {
  res.json(await emailChoices(token(req)));
});
unsubscribeRouter.put("/:token", async (req, res) => {
  const choices = z.object({ emailReplies: z.boolean(), emailAnnouncements: z.boolean(), emailEvents: z.boolean() }).parse(req.body ?? {});
  res.json(await setEmailChoices(token(req), choices));
});
