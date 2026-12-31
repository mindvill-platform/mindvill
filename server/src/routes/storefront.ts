import { Router } from "express";
import { z } from "zod";
import { HttpError } from "../lib/errors.js";
import { feeConfig, processingConfig } from "../services/fees.js";
import { publicAcademy, readLesson } from "../services/academy.js";
import { readPreview } from "../services/courses.js";
import { getStorefront, getStorefrontProduct } from "../services/storefront.js";
import { createReport, REPORT_REASONS } from "../services/reports.js";
import { optionalAuth } from "../middleware/auth.js";
import { ipHash } from "../lib/legal.js";
import { getOrCreateProfile } from "../services/profiles.js";

// Public, no sign-in: what buyers see at mindvill.com/<store> and mindvill.com/<store>/<product>
export const storefrontRouter = Router();

const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80);
function readSlug(value: unknown) {
  const parsed = slug.safeParse(value);
  if (!parsed.success) throw new HttpError(404, "Not found", "not_found");
  return parsed.data;
}

storefrontRouter.use((_req, res, next) => {
  // Short shared caching: a seller's edits show up within a minute
  res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
  next();
});

// GET /public/fees: the current fee rates, for the home page's calculator. Never a store's own terms.
storefrontRouter.get("/fees", async (_req, res) => {
  const [config, processing] = await Promise.all([feeConfig(), processingConfig()]);
  res.json({ config, processing });
});

storefrontRouter.get("/stores/:storeSlug", async (req, res) => {
  res.json(await getStorefront(readSlug(req.params.storeSlug)));
});

storefrontRouter.get("/stores/:storeSlug/products/:productSlug", async (req, res) => {
  res.json(await getStorefrontProduct(readSlug(req.params.storeSlug), readSlug(req.params.productSlug)));
});

// GET …/lessons/:lessonId: a course's free preview lesson
storefrontRouter.get("/stores/:storeSlug/products/:productSlug/lessons/:lessonId", async (req, res) => {
  const lessonId = z.uuid().safeParse(req.params.lessonId);
  if (!lessonId.success) throw new HttpError(404, "Lesson not found", "not_found");
  res.json(await readPreview(readSlug(req.params.storeSlug), readSlug(req.params.productSlug), lessonId.data));
});

// The Academy, for people without an account: what's in it, and the first lesson of each course
storefrontRouter.get("/academy", async (_req, res) => {
  res.json(await publicAcademy());
});
storefrontRouter.get("/academy/:course/:lesson", async (req, res) => {
  res.json({ lesson: await readLesson(readSlug(req.params.course), readSlug(req.params.lesson), { firstOnly: true }) });
});

const reporterEmail = z.email("Enter a valid email address").trim().toLowerCase();
const reportBody = z.object({
  reason: z.enum(REPORT_REASONS, "Pick a reason"),
  details: z.string().trim().min(10, "Tell us a bit more (at least 10 characters)").max(2000, "Use 2,000 characters or fewer"),
  email: reporterEmail.optional(),
});

// POST /public/products/:id/reports: "Report this product", signed in or not
storefrontRouter.post("/products/:id/reports", optionalAuth, async (req, res) => {
  res.set("Cache-Control", "no-store");
  const id = z.uuid().safeParse(req.params.id);
  if (!id.success) throw new HttpError(404, "Product not found", "not_found");
  // Signed in: the account's email. Otherwise the email they typed, so we can follow up.
  const signedIn = req.auth?.email?.toLowerCase();
  const body = (signedIn ? reportBody : reportBody.extend({ email: reporterEmail })).parse(req.body ?? {});
  const email = signedIn ?? body.email!;
  // The account may never have opened the dashboard, so make sure its profile exists to link to
  const reporter = req.auth ? await getOrCreateProfile(req.auth).catch(() => null) : null;
  const result = await createReport({
    productId: id.data, reason: body.reason, details: body.details, email,
    reporterId: reporter?.id ?? null, ipHash: ipHash(req),
  });
  res.status(result.duplicate ? 200 : 201).json(result);
});
