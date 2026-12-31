import { Router } from "express";
import { z } from "zod";
import { HttpError } from "../lib/errors.js";
import { lessonInput as lesson, lessonTitle as title } from "../lib/lesson.js";
import { getAdmin } from "../middleware/admin.js";
import { getAuth, requireAuth } from "../middleware/auth.js";
import { getOrCreateProfile } from "../services/profiles.js";
import {
  academyFor, createCourse, createLesson, deleteCourse, deleteLesson, getLessonForTeam, listForTeam, markLesson, markWelcomed, move, readLesson,
  updateCourse, updateLesson,
} from "../services/academy.js";

function id(value: unknown) {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw new HttpError(404, "Not found", "not_found");
  return parsed.data;
}

// ---------- Anyone with an account (without one: /public/academy in storefront.ts) ----------
export const academyRouter = Router();
academyRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
}, requireAuth);

academyRouter.get("/", async (req, res) => {
  res.json(await academyFor(await getOrCreateProfile(getAuth(req))));
});
academyRouter.get("/:course/:lesson", async (req, res) => {
  res.json({ lesson: await readLesson(req.params.course, req.params.lesson, { firstOnly: false }) });
});
academyRouter.put("/welcomed", async (req, res) => {
  await markWelcomed(getAuth(req).id);
  res.json({ ok: true });
});
academyRouter.put("/lessons/:id/done", async (req, res) => {
  const { done } = z.object({ done: z.boolean() }).parse(req.body ?? {});
  await markLesson(getAuth(req).id, id(req.params.id), done);
  res.json({ done });
});

// ---------- The team (mounted under /admin, which checks the admin role) ----------
export const adminAcademyRouter = Router();

const course = z.object({
  title,
  subject: z.string().trim().min(2, "Give it a subject, like Marketing or Crafts").max(40, "Use 40 characters or fewer"),
  summary: z.string().trim().min(10, "Say what it teaches, in a sentence").max(300, "Use 300 characters or fewer"),
  published: z.boolean(),
});
const videoMinutes = z.object({ videoMinutes: z.coerce.number("Use a number of minutes").int("Use whole minutes").min(0).max(600, "That's too long for one lesson").nullish().transform((v) => v || null) });
/** A lesson, and how long its video is. The other lessons' editor doesn't ask for that. */
const academyLesson = (body: unknown) => ({ ...lesson.parse(body ?? {}), ...videoMinutes.parse(body ?? {}) });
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
  res.status(201).json({ lesson: await createLesson(getAdmin(req), id(req.params.id), academyLesson(req.body)) });
});
adminAcademyRouter.get("/lessons/:id", async (req, res) => {
  res.json({ lesson: await getLessonForTeam(id(req.params.id)) });
});
adminAcademyRouter.put("/lessons/:id", async (req, res) => {
  res.json({ lesson: await updateLesson(getAdmin(req), id(req.params.id), academyLesson(req.body)) });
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
