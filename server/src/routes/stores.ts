import { Router } from "express";
import { z } from "zod";
import { requireAuth, getAuth } from "../middleware/auth.js";
import { getOrCreateProfile } from "../services/profiles.js";
import { requireCurrentTerms } from "../services/legal.js";
import { ipHash, userAgent } from "../lib/legal.js";
import { createStore, getStoreByOwner, isSlugTaken, setPicture, startPictureUpload, updateStore } from "../services/stores.js";
import { slugProblem, SLUG_MAX } from "../lib/slug.js";
import { HttpError } from "../lib/errors.js";

export const storesRouter = Router();

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(SLUG_MAX + 10)
  .superRefine((slug, ctx) => {
    const problem = slugProblem(slug);
    if (problem) ctx.addIssue({ code: "custom", message: problem });
  });

const storeSchema = z.object({
  name: z.string().trim().min(2, "Use at least 2 characters").max(60, "Use 60 characters or fewer"),
  slug: slugSchema,
  bio: z.string().trim().max(300, "Use 300 characters or fewer").nullable().optional()
    .transform((v) => (v ? v : null)),
});
// Who pays the platform fee on this store's sales; null goes back to the platform default
const updateSchema = storeSchema.partial().extend({ feePayer: z.enum(["creator", "customer"]).nullable().optional() }).strict();

// GET /stores/slug-available?slug=ada-books (public, used while typing)
storesRouter.get("/slug-available", async (req, res) => {
  const raw = typeof req.query.slug === "string" ? req.query.slug.trim().toLowerCase() : "";
  const problem = slugProblem(raw);
  if (problem) {
    res.json({ slug: raw, available: false, reason: problem });
    return;
  }
  const taken = await isSlugTaken(raw);
  res.json({ slug: raw, available: !taken, reason: taken ? "That link is already taken" : null });
});

// Everything below needs a signed-in user
storesRouter.use(requireAuth);

// GET /stores/me: the seller's store, or null
storesRouter.get("/me", async (req, res) => {
  const store = await getStoreByOwner(getAuth(req).id);
  res.json({ store });
});

// POST /stores: create the seller's store
storesRouter.post("/", async (req, res) => {
  const auth = getAuth(req);
  const input = storeSchema.parse(req.body ?? {});
  await getOrCreateProfile(auth); // the store row references the profile
  // Opening a store makes you a seller: the creator terms must be accepted first (Addendum A §12)
  await requireCurrentTerms(auth, { ipHash: ipHash(req), userAgent: userAgent(req) });
  const store = await createStore(auth.id, input);
  res.status(201).json({ store });
});

// PATCH /stores/me: update name, link or bio
storesRouter.patch("/me", async (req, res) => {
  const auth = getAuth(req);
  const changes = updateSchema.parse(req.body ?? {});
  if (Object.keys(changes).length === 0) throw new HttpError(400, "Nothing to update", "empty_update");
  const store = await updateStore(auth.id, changes);
  res.json({ store });
});

// POST /stores/me/picture/uploads: a one-time link to upload the store's picture straight to storage
storesRouter.post("/me/picture/uploads", async (req, res) => {
  const file = z
    .object({ fileName: z.string().trim().min(1).max(200), sizeBytes: z.number().int().positive(), mimeType: z.string().max(200) })
    .parse(req.body ?? {});
  res.status(201).json({ upload: await startPictureUpload(getAuth(req).id, file) });
});

// PUT /stores/me/picture: use the picture that was uploaded
storesRouter.put("/me/picture", async (req, res) => {
  const { path } = z.object({ path: z.string().min(1).max(500) }).parse(req.body ?? {});
  res.json({ store: await setPicture(getAuth(req).id, path) });
});

// DELETE /stores/me/picture
storesRouter.delete("/me/picture", async (req, res) => {
  res.json({ store: await setPicture(getAuth(req).id, null) });
});
