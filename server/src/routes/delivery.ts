import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { requireAuth, getAuth } from "../middleware/auth.js";
import { HttpError } from "../lib/errors.js";
import { createDownload, getDelivery, getLibrary } from "../services/delivery.js";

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

// GET /library: everything bought with the signed-in user's email
libraryRouter.get("/", async (req, res) => {
  const { email } = getAuth(req);
  res.json({ purchases: email ? await getLibrary(email) : [] });
});
