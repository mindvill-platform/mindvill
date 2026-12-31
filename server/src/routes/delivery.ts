import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { requireAuth, getAuth } from "../middleware/auth.js";
import { HttpError } from "../lib/errors.js";
import { createDownload, getDeliveredLesson, getDelivery, getLibrary, markDeliveredLesson } from "../services/delivery.js";

// Buyer side. /delivery/* works with the secret link alone; /library needs a signed-in buyer.
// Both are private to the buyer: never cache them anywhere.
const noStore: RequestHandler = (_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
};
export const deliveryRouter = Router();
deliveryRouter.use(noStore);
export const libraryRouter = Router();
libraryRouter.use(noStore, requireAuth);

// GET /delivery/:token: the purchase and its files
deliveryRouter.get("/:token", async (req, res) => {
  res.json(await getDelivery(String(req.params.token)));
});

// POST /delivery/:token/files/:fileId: a short-lived link to download one file
deliveryRouter.post("/:token/files/:fileId", async (req, res) => {
  const fileId = z.uuid().safeParse(req.params.fileId);
  if (!fileId.success) throw new HttpError(404, "File not found", "not_found");
  res.json(await createDownload(String(req.params.token), fileId.data));
});

function lessonId(value: unknown) {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw new HttpError(404, "Lesson not found", "not_found");
  return parsed.data;
}

// GET /delivery/:token/lessons/:lessonId: a lesson of the course they bought
deliveryRouter.get("/:token/lessons/:lessonId", async (req, res) => {
  res.json(await getDeliveredLesson(req.params.token, lessonId(req.params.lessonId)));
});

// PUT /delivery/:token/lessons/:lessonId/done: { done }
deliveryRouter.put("/:token/lessons/:lessonId/done", async (req, res) => {
  const { done } = z.object({ done: z.boolean() }).parse(req.body ?? {});
  await markDeliveredLesson(req.params.token, lessonId(req.params.lessonId), done);
  res.json({ done });
});

// GET /library: everything bought with the signed-in user's email
libraryRouter.get("/", async (req, res) => {
  const { email } = getAuth(req);
  res.json({ purchases: email ? await getLibrary(email) : [] });
});
