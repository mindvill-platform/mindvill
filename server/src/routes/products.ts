import { Router } from "express";
import { z } from "zod";
import { requireAuth, getAuth } from "../middleware/auth.js";
import { HttpError } from "../lib/errors.js";
import { lessonInput } from "../lib/lesson.js";
import { createLesson, deleteLesson, getOwnLesson, lessonsForOwner, moveLesson, updateLesson } from "../services/courses.js";
import { teachingFor } from "../services/teaching.js";
import {
  MIN_PRICE_KOBO, confirmFile, createProduct, createUpload, deleteFile, deleteProduct, fileDownloadUrl,
  getOwnedProduct, listProducts, productDetail, removeCover, setCover, updateProduct,
} from "../services/products.js";

export const productsRouter = Router();
productsRouter.use(requireAuth);

const MAX_PRICE_KOBO = 1_000_000_000; // ₦10,000,000

const price = z
  .number({ error: "Enter a price" })
  .int("Price must be in kobo (a whole number)")
  .min(0)
  .max(MAX_PRICE_KOBO, "The highest price is ₦10,000,000")
  .refine((v) => v === 0 || v >= MIN_PRICE_KOBO, "The lowest price is ₦100, or ₦0 for a free product");

const productInput = z.object({
  title: z.string().trim().min(2, "Use at least 2 characters").max(120, "Use 120 characters or fewer"),
  price,
  description: z.string().trim().max(5000, "Use 5,000 characters or fewer").nullable().optional()
    .transform((v) => (v ? v : null)),
  nextSteps: z.string().trim().max(2000, "Use 2,000 characters or fewer").nullable().optional()
    .transform((v) => (v ? v : null)),
});

const id = z.uuid();
function params(req: { params: Record<string, string | undefined> }) {
  const productId = id.safeParse(req.params.productId);
  if (!productId.success) throw new HttpError(404, "Product not found", "not_found");
  const fileId = req.params.fileId === undefined ? undefined : id.safeParse(req.params.fileId);
  if (fileId && !fileId.success) throw new HttpError(404, "File not found", "not_found");
  const lessonId = req.params.lessonId === undefined ? undefined : id.safeParse(req.params.lessonId);
  if (lessonId && !lessonId.success) throw new HttpError(404, "Lesson not found", "not_found");
  return { productId: productId.data, fileId: fileId?.data, lessonId: lessonId?.data };
}

// GET /products: the seller's products
productsRouter.get("/", async (req, res) => {
  res.json({ products: await listProducts(getAuth(req).id) });
});

// POST /products: create a draft
productsRouter.post("/", async (req, res) => {
  const input = productInput.extend({ kind: z.enum(["digital", "service", "course"]).default("digital") }).parse(req.body ?? {});
  const product = await createProduct(getAuth(req).id, input);
  res.status(201).json({ product: await productDetail(product) });
});

// GET /products/:productId
productsRouter.get("/:productId", async (req, res) => {
  const product = await getOwnedProduct(getAuth(req).id, params(req).productId);
  res.json({ product: await productDetail(product) });
});

// PATCH /products/:productId: details, or status (publish / unpublish / archive)
productsRouter.patch("/:productId", async (req, res) => {
  const changes = productInput
    .partial()
    .extend({ status: z.enum(["draft", "published", "archived"]).optional() })
    .strict()
    .parse(req.body ?? {});
  if (Object.keys(changes).length === 0) throw new HttpError(400, "Nothing to update", "empty_update");
  const product = await updateProduct(getAuth(req).id, params(req).productId, changes);
  res.json({ product: await productDetail(product) });
});

// DELETE /products/:productId
productsRouter.delete("/:productId", async (req, res) => {
  await deleteProduct(getAuth(req).id, params(req).productId);
  res.status(204).end();
});

// POST /products/:productId/uploads: a one-time link to upload a file or cover directly to storage
productsRouter.post("/:productId/uploads", async (req, res) => {
  const input = z
    .object({
      kind: z.enum(["file", "cover"]),
      fileName: z.string().trim().min(1).max(200),
      sizeBytes: z.number().int().positive(),
      mimeType: z.string().max(200).default("application/octet-stream"),
    })
    .parse(req.body ?? {});
  res.status(201).json({ upload: await createUpload(getAuth(req).id, params(req).productId, input) });
});

// POST /products/:productId/files: record a file after it's uploaded
productsRouter.post("/:productId/files", async (req, res) => {
  const input = z
    .object({ path: z.string().min(1).max(500), fileName: z.string().trim().min(1).max(200), mimeType: z.string().max(200).nullable().default(null) })
    .parse(req.body ?? {});
  res.status(201).json({ file: await confirmFile(getAuth(req).id, params(req).productId, input) });
});

// DELETE /products/:productId/files/:fileId
productsRouter.delete("/:productId/files/:fileId", async (req, res) => {
  const { productId, fileId } = params(req);
  await deleteFile(getAuth(req).id, productId, fileId!);
  res.status(204).end();
});

// GET /products/:productId/files/:fileId/download: short-lived link for the seller
productsRouter.get("/:productId/files/:fileId/download", async (req, res) => {
  const { productId, fileId } = params(req);
  res.json({ url: await fileDownloadUrl(getAuth(req).id, productId, fileId!) });
});

// PUT /products/:productId/cover: use an uploaded image as the cover
productsRouter.put("/:productId/cover", async (req, res) => {
  const { path } = z.object({ path: z.string().min(1).max(500) }).parse(req.body ?? {});
  const product = await setCover(getAuth(req).id, params(req).productId, path);
  res.json({ product: await productDetail(product) });
});

// DELETE /products/:productId/cover
productsRouter.delete("/:productId/cover", async (req, res) => {
  const product = await removeCover(getAuth(req).id, params(req).productId);
  res.json({ product: await productDetail(product) });
});

// ---------- A course's lessons ----------
const courseLesson = z.object({ freePreview: z.boolean().default(false) });
const readLessonBody = (body: unknown) => ({ ...lessonInput.parse(body ?? {}), ...courseLesson.parse(body ?? {}) });

// GET /products/:productId/lessons → { lessons, teaching: { allowed, until } }
productsRouter.get("/:productId/lessons", async (req, res) => {
  const ownerId = getAuth(req).id;
  const product = await getOwnedProduct(ownerId, params(req).productId);
  const [lessons, teaching] = await Promise.all([lessonsForOwner(product.id), teachingFor(ownerId)]);
  res.json({ lessons, teaching });
});

productsRouter.post("/:productId/lessons", async (req, res) => {
  res.status(201).json({ lesson: await createLesson(getAuth(req).id, params(req).productId, readLessonBody(req.body)) });
});

// GET /products/:productId/lessons/:lessonId: to edit, or only to look once Pro has ended
productsRouter.get("/:productId/lessons/:lessonId", async (req, res) => {
  const { productId, lessonId } = params(req);
  const ownerId = getAuth(req).id;
  const [lesson, teaching] = await Promise.all([getOwnLesson(ownerId, productId, lessonId!), teachingFor(ownerId)]);
  res.json({ lesson, teaching });
});

productsRouter.put("/:productId/lessons/:lessonId", async (req, res) => {
  const { productId, lessonId } = params(req);
  res.json({ lesson: await updateLesson(getAuth(req).id, productId, lessonId!, readLessonBody(req.body)) });
});

productsRouter.delete("/:productId/lessons/:lessonId", async (req, res) => {
  const { productId, lessonId } = params(req);
  await deleteLesson(getAuth(req).id, productId, lessonId!);
  res.status(204).end();
});

productsRouter.post("/:productId/lessons/:lessonId/move", async (req, res) => {
  const { productId, lessonId } = params(req);
  const { direction } = z.object({ direction: z.enum(["up", "down"]) }).parse(req.body ?? {});
  await moveLesson(getAuth(req).id, productId, lessonId!, direction);
  res.json({ ok: true });
});
