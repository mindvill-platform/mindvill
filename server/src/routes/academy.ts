import { Router } from "express";
import { z } from "zod";
import { HttpError } from "../lib/errors.js";
import { parseQuiz, videoEmbed } from "../lib/lesson.js";
import { getAdmin } from "../middleware/admin.js";
import { getAuth, requireAuth } from "../middleware/auth.js";
import {
  academyFor, createCourse, createLesson, deleteCourse, deleteLesson, getLessonForTeam, listForTeam, markLesson, move, readLesson,
  updateCourse, updateLesson,
} from "../services/academy.js";

function id(value: unknown) {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw new HttpError(404, "Not found", "not_found");
  return parsed.data;
}

// ---------- Creators ----------
export const academyRouter = Router();
academyRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
}, requireAuth);

academyRouter.get("/", async (req, res) => {
  res.json(await academyFor(getAuth(req).id));
});
academyRouter.get("/:course/:lesson", async (req, res) => {
  res.json({ lesson: await readLesson(getAuth(req).id, req.params.course, req.params.lesson) });
});
academyRouter.put("/lessons/:id/done", async (req, res) => {
  const { done } = z.object({ done: z.boolean() }).parse(req.body ?? {});
  await markLesson(getAuth(req).id, id(req.params.id), done);
  res.json({ done });
});

// ---------- The team (mounted under /admin, which checks the admin role) ----------
export const adminAcademyRouter = Router();

const title = z.string().trim().min(3, "Use at least 3 characters").max(120, "Use 120 characters or fewer");
const course = z.object({
  title,
  subject: z.string().trim().min(2, "Give it a subject, like Marketing or Crafts").max(40, "Use 40 characters or fewer"),
  summary: z.string().trim().min(10, "Say what it teaches, in a sentence").max(300, "Use 300 characters or fewer"),
  published: z.boolean(),
});
const lesson = z
  .object({
    title,
    chapter: z.string().trim().max(80, "Use 80 characters or fewer").nullish().transform((v) => v || null),
    body: z.string().trim().max(50_000, "That's too long for one lesson: split it"),
    video: z.string().trim().max(300).nullish().transform((v) => v || null),
    quiz: z.string().trim().max(10_000, "That quiz is too long"),
    published: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.video && !videoEmbed(v.video)) ctx.addIssue({ code: "custom", path: ["video"], message: "Paste a link from Cloudflare Stream, Bunny Stream, Vimeo or YouTube" });
    const { problem } = parseQuiz(v.quiz);
    if (problem) ctx.addIssue({ code: "custom", path: ["quiz"], message: problem });
    if (v.published && !v.body && !v.video) ctx.addIssue({ code: "custom", path: ["body"], message: "Write something or add a video before publishing" });
  })
  .transform(({ video, ...rest }) => ({ ...rest, videoUrl: video && videoEmbed(video) }));
const direction = z.object({ direction: z.enum(["up", "down"]) });

adminAcademyRouter.get("/", async (_req, res) => {
  res.json({ courses: await listForTeam() });
});
adminAcademyRouter.post("/courses", async (req, res) => {
  res.status(201).json({ course: await createCourse(getAdmin(req), course.parse(req.body ?? {})) });
});
adminAcademyRouter.put("/courses/:id", async (req, res) => {
  res.json({ course: await updateCourse(getAdmin(req), id(req.params.id), course.parse(req.body ?? {})) });
});
adminAcademyRouter.delete("/courses/:id", async (req, res) => {
  await deleteCourse(getAdmin(req), id(req.params.id));
  res.json({ ok: true });
});
adminAcademyRouter.post("/courses/:id/lessons", async (req, res) => {
  res.status(201).json({ lesson: await createLesson(getAdmin(req), id(req.params.id), lesson.parse(req.body ?? {})) });
});
adminAcademyRouter.get("/lessons/:id", async (req, res) => {
  res.json({ lesson: await getLessonForTeam(id(req.params.id)) });
});
adminAcademyRouter.put("/lessons/:id", async (req, res) => {
  res.json({ lesson: await updateLesson(getAdmin(req), id(req.params.id), lesson.parse(req.body ?? {})) });
});
adminAcademyRouter.delete("/lessons/:id", async (req, res) => {
  await deleteLesson(getAdmin(req), id(req.params.id));
  res.json({ ok: true });
});
adminAcademyRouter.post("/:kind/:id/move", async (req, res) => {
  const kind = z.enum(["courses", "lessons"]).parse(req.params.kind);
  await move(kind === "courses" ? "course" : "lesson", id(req.params.id), direction.parse(req.body ?? {}).direction);
  res.json({ ok: true });
});
