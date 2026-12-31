import { Router } from "express";
import { z } from "zod";
import { getAuth, requireAuth } from "../middleware/auth.js";
import { HttpError } from "../lib/errors.js";
import { courseDownload, courseHome, markDone, openLesson } from "../services/learning.js";
import { getOrCreateProfile } from "../services/profiles.js";

// Creators' courses, opened with an account. Who can is decided in services/learning.ts, on every request.
export const learnRouter = Router();
learnRouter.use((_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
}, requireAuth);

function id(value: unknown, what = "Course") {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw new HttpError(404, `${what} not found`, "not_found");
  return parsed.data;
}

learnRouter.get("/:courseId", async (req, res) => {
  res.json(await courseHome(id(req.params.courseId), await getOrCreateProfile(getAuth(req))));
});

learnRouter.get("/:courseId/lessons/:lessonId", async (req, res) => {
  res.json(await openLesson(id(req.params.courseId), id(req.params.lessonId, "Lesson"), await getOrCreateProfile(getAuth(req))));
});

learnRouter.put("/:courseId/lessons/:lessonId/done", async (req, res) => {
  const { done } = z.object({ done: z.boolean() }).parse(req.body ?? {});
  await markDone(id(req.params.courseId), id(req.params.lessonId, "Lesson"), await getOrCreateProfile(getAuth(req)), done);
  res.json({ done });
});

learnRouter.post("/:courseId/files/:fileId", async (req, res) => {
  res.json({ url: await courseDownload(id(req.params.courseId), id(req.params.fileId, "File"), await getOrCreateProfile(getAuth(req))) });
});
