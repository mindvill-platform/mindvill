import { Router } from "express";
import { z } from "zod";
import { requireAuth, getAuth } from "../middleware/auth.js";
import { HttpError } from "../lib/errors.js";
import { lessonInput } from "../lib/lesson.js";
import { createLesson, createModule, deleteLesson, deleteModule, getOwnLesson, lessonsForOwner, modulesOf, moveChapter, moveLesson, moveModule, renameChapter, renameModule, updateLesson } from "../services/courses.js";
import { studentsOf } from "../services/learning.js";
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

// Who can open a course. Checked against each other in services/products.ts.
const courseRules = z.object({
  courseAccess: z.enum(["open", "purchase", "members", "level", "time", "product", "private"]).optional(),
  courseLevel: z.number().int().min(2, "Choose level 2 or higher").max(9).nullable().optional(),
  courseDays: z.number({ error: "Enter a number of days" }).int("Use a whole number").min(1, "Use at least 1 day").max(365, "Use 365 days or fewer").nullable().optional(),
  courseProductId: z.uuid("Choose a product").nullable().optional(),
});

const id = z.uuid();
function params(req: { params: Record<string, string | undefined> }) {
  const productId = id.safeParse(req.params.productId);
  if (!productId.success) throw new HttpError(404, "Product not found", "not_found");
  const fileId = req.params.fileId === undefined ? undefined : id.safeParse(req.params.fileId);
  if (fileId && !fileId.success) throw new HttpError(404, "File not found", "not_found");
  const lessonId = req.params.lessonId === undefined ? undefined : id.safeParse(req.params.lessonId);
  if (lessonId && !lessonId.success) throw new HttpError(404, "Lesson not found", "not_found");
  const moduleId = req.params.moduleId === undefined ? undefined : id.safeParse(req.params.moduleId);
  if (moduleId && !moduleId.success) throw new HttpError(404, "Module not found", "not_found");
  return { productId: productId.data, fileId: fileId?.data, lessonId: lessonId?.data, moduleId: moduleId?.data };
}

// GET /products: the seller's products
productsRouter.get("/", async (req, res) => {
  res.json({ products: await listProducts(getAuth(req).id) });
});

// POST /products: create a draft
productsRouter.post("/", async (req, res) => {
  const input = productInput.extend(courseRules.shape).extend({ kind: z.enum(["digital", "service", "course"]).default("digital") }).parse(req.body ?? {});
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
    .extend(courseRules.shape)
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
    .object({ path: z.string().min(1).max(500), fileName: z.string().trim().min(1).max(200), mimeType: z.string().max(200).nullable().default(null), lessonId: z.uuid().nullable().optional() })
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

// ---------- A course's modules and lessons ----------
const courseLesson = z.object({ freePreview: z.boolean().default(false), moduleId: z.uuid().nullable().default(null) });
const readLessonBody = (body: unknown) => ({ ...lessonInput.parse(body ?? {}), ...courseLesson.parse(body ?? {}) });

// GET /products/:productId/lessons → { modules, lessons, students, teaching: { allowed, until } }
productsRouter.get("/:productId/lessons", async (req, res) => {
  const ownerId = getAuth(req).id;
  const product = await getOwnedProduct(ownerId, params(req).productId);
  const [modules, lessons, students, teaching] = await Promise.all([modulesOf(product.id), lessonsForOwner(product.id), studentsOf(product.id), teachingFor(ownerId)]);
  res.json({ modules, lessons, students, teaching });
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

const moduleTitle = z.object({ title: z.string().trim().min(2, "Use at least 2 characters").max(100, "Use 100 characters or fewer") });

productsRouter.post("/:productId/modules", async (req, res) => {
  const { title } = moduleTitle.parse(req.body ?? {});
  res.status(201).json({ module: await createModule(getAuth(req).id, params(req).productId, title) });
});

productsRouter.patch("/:productId/modules/:moduleId", async (req, res) => {
  const { productId, moduleId } = params(req);
  const { title } = moduleTitle.parse(req.body ?? {});
  res.json({ module: await renameModule(getAuth(req).id, productId, moduleId!, title) });
});

// DELETE …/modules/:moduleId: its pages stay in the course, outside any module
productsRouter.delete("/:productId/modules/:moduleId", async (req, res) => {
  const { productId, moduleId } = params(req);
  await deleteModule(getAuth(req).id, productId, moduleId!);
  res.status(204).end();
});

productsRouter.post("/:productId/modules/:moduleId/move", async (req, res) => {
  const { productId, moduleId } = params(req);
  const { direction } = z.object({ direction: z.enum(["up", "down"]) }).parse(req.body ?? {});
  await moveModule(getAuth(req).id, productId, moduleId!, direction);
  res.json({ ok: true });
});

// A chapter is a name shared by some pages of a module, so it's found by that name
const chapterOf = z.object({ moduleId: z.uuid().nullable(), chapter: z.string().min(1).max(200) });

// PUT …/chapters: rename one, or with a null title take it away and keep its pages
productsRouter.put("/:productId/chapters", async (req, res) => {
  const { title, ...chapter } = chapterOf.extend({ title: z.string().trim().min(2, "Use at least 2 characters").max(80, "Use 80 characters or fewer").nullable() }).parse(req.body ?? {});
  await renameChapter(getAuth(req).id, params(req).productId, chapter, title);
  res.json({ ok: true });
});

productsRouter.post("/:productId/chapters/move", async (req, res) => {
  const { direction, ...chapter } = chapterOf.extend({ direction: z.enum(["up", "down"]) }).parse(req.body ?? {});
  await moveChapter(getAuth(req).id, params(req).productId, chapter, direction);
  res.json({ ok: true });
});
