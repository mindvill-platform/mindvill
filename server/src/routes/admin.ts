import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { getAdmin, requireAdmin } from "../middleware/admin.js";
import { HttpError } from "../lib/errors.js";
import { listAudit } from "../services/audit.js";
import { dismissReport, listReports, takeDownReported } from "../services/reports.js";
import { listSettings } from "../services/settings.js";
import { getTicketForSupport, listQueue, setTicketStatus, supportMetrics, supportReply } from "../services/support.js";
import {
  blockProduct, getStoreDetail, holdOrder, holdStore, listOrders, listProducts, listStores, overview,
  releaseOrder, releaseStore, setFeeWaiver, unblockProduct, updateSetting,
} from "../services/admin.js";
import { journal, storeStatement, trialBalance } from "../services/ledger.js";
import { endPro, givePro } from "../services/pro.js";
import { adminAcademyRouter } from "./academy.js";
import { statementRange } from "./wallet.js";
import { db } from "../db/index.js";
import { stores } from "../db/schema.js";
import { eq } from "drizzle-orm";

export const adminRouter = Router();
adminRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
adminRouter.use(requireAuth, requireAdmin);
adminRouter.use("/academy", adminAcademyRouter);

const reasonBody = z.object({
  reason: z.string().trim().min(5, "Say why in a few words (at least 5 characters)").max(500, "Use 500 characters or fewer"),
});
const query = z.object({
  q: z.string().trim().max(100).optional().transform((v) => v || undefined),
  held: z.enum(["1", "true"]).optional().transform((v) => (v ? true : undefined)),
  blocked: z.enum(["1", "true"]).optional().transform((v) => (v ? true : undefined)),
  status: z.enum(["draft", "published", "archived"]).optional(),
});

function idParam(value: string | undefined, noun: string) {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw new HttpError(404, `${noun} not found`, "not_found");
  return parsed.data;
}

adminRouter.get("/overview", async (_req, res) => {
  res.json(await overview());
});

// ---------- Stores ----------
adminRouter.get("/stores", async (req, res) => {
  const { q, held } = query.parse(req.query);
  res.json({ stores: await listStores({ q, held }) });
});
adminRouter.get("/stores/:id", async (req, res) => {
  res.json(await getStoreDetail(idParam(req.params.id, "Store")));
});
adminRouter.post("/stores/:id/hold", async (req, res) => {
  const { reason } = reasonBody.parse(req.body ?? {});
  res.json({ store: await holdStore(getAdmin(req), idParam(req.params.id, "Store"), reason) });
});
adminRouter.post("/stores/:id/release", async (req, res) => {
  const { reason } = reasonBody.parse(req.body ?? {});
  res.json({ store: await releaseStore(getAdmin(req), idParam(req.params.id, "Store"), reason) });
});

// Launch fee waiver (Addendum A §3): no platform fee until a date, or until sales reach an amount
adminRouter.put("/stores/:id/fee-waiver", async (req, res) => {
  const body = reasonBody
    .extend({
      until: z.iso.datetime({ offset: true }).nullable(),
      limit: z.number().int().min(100, "At least ₦1").max(100_000_000_000, "That's too much").nullable(),
    })
    .parse(req.body ?? {});
  const until = body.until ? new Date(body.until) : null;
  if (until && until <= new Date()) throw new HttpError(400, "Choose a date in the future", "past_date");
  res.json({ store: await setFeeWaiver(getAdmin(req), idParam(req.params.id, "Store"), { until, limit: body.limit }, body.reason) });
});

// Pro for the store's owner: give free days, or end it now
adminRouter.post("/stores/:id/pro", async (req, res) => {
  const body = reasonBody.extend({ days: z.number().int().min(1, "At least 1 day").max(366, "At most 366 days at a time") }).parse(req.body ?? {});
  res.json(await givePro(getAdmin(req), idParam(req.params.id, "Store"), body.days, body.reason));
});
adminRouter.post("/stores/:id/pro/end", async (req, res) => {
  const { reason } = reasonBody.parse(req.body ?? {});
  res.json(await endPro(getAdmin(req), idParam(req.params.id, "Store"), reason));
});

// Settlement statement for one store (CSV), the same one the creator downloads
adminRouter.get("/stores/:id/statement", async (req, res) => {
  const id = idParam(req.params.id, "Store");
  const [store] = await db.select({ slug: stores.slug }).from(stores).where(eq(stores.id, id));
  if (!store) throw new HttpError(404, "Store not found", "not_found");
  const range = statementRange.parse(req.query);
  res.json({ ...(await storeStatement(id, range.from, range.to)), fileName: `mindvill-statement-${store.slug}-${range.label}.csv` });
});

// ---------- Ledger ----------
adminRouter.get("/ledger", async (req, res) => {
  const q = z
    .object({ store: z.uuid().optional(), before: z.iso.datetime({ offset: true }).optional() })
    .parse(req.query);
  res.json({
    ...(await trialBalance()),
    journal: await journal({ storeId: q.store, before: q.before ? new Date(q.before) : undefined, limit: 50 }),
  });
});

// ---------- Products ----------
adminRouter.get("/products", async (req, res) => {
  const { q, blocked, status } = query.parse(req.query);
  res.json({ products: await listProducts({ q, blocked, status }) });
});
adminRouter.post("/products/:id/block", async (req, res) => {
  const { reason } = reasonBody.parse(req.body ?? {});
  res.json({ product: await blockProduct(getAdmin(req), idParam(req.params.id, "Product"), reason) });
});
// ---------- Reports ("Report this product") ----------
const reportQuery = z.object({ status: z.enum(["open", "dismissed", "actioned", "all"]).optional() });
adminRouter.get("/reports", async (req, res) => {
  res.json({ reports: await listReports(reportQuery.parse(req.query)) });
});
adminRouter.post("/reports/:id/dismiss", async (req, res) => {
  const { reason } = reasonBody.parse(req.body ?? {});
  await dismissReport(getAdmin(req), idParam(req.params.id, "Report"), reason);
  res.json({ ok: true });
});
adminRouter.post("/reports/:id/take-down", async (req, res) => {
  const { reason } = reasonBody.parse(req.body ?? {});
  res.json(await takeDownReported(getAdmin(req), idParam(req.params.id, "Report"), reason));
});

adminRouter.post("/products/:id/unblock", async (req, res) => {
  const { reason } = reasonBody.parse(req.body ?? {});
  res.json({ product: await unblockProduct(getAdmin(req), idParam(req.params.id, "Product"), reason) });
});

// ---------- Sales ----------
adminRouter.get("/orders", async (req, res) => {
  const { q, held } = query.parse(req.query);
  res.json({ orders: await listOrders({ q, held }) });
});
adminRouter.post("/orders/:id/hold", async (req, res) => {
  const { reason } = reasonBody.parse(req.body ?? {});
  res.json({ order: await holdOrder(getAdmin(req), idParam(req.params.id, "Sale"), reason) });
});
adminRouter.post("/orders/:id/release", async (req, res) => {
  const { reason } = reasonBody.parse(req.body ?? {});
  res.json({ order: await releaseOrder(getAdmin(req), idParam(req.params.id, "Sale"), reason) });
});

// ---------- Settings ----------
adminRouter.get("/settings", async (_req, res) => {
  res.json({ settings: await listSettings() });
});
adminRouter.put("/settings/:key", async (req, res) => {
  const body = reasonBody.extend({ value: z.union([z.number(), z.string()]) }).parse(req.body ?? {});
  await updateSetting(getAdmin(req), String(req.params.key), body.value, body.reason);
  res.json({ settings: await listSettings() });
});

// ---------- Support tickets ----------
const ticketStatus = z.enum(["open", "in_progress", "awaiting_creator", "resolved"]);

adminRouter.get("/tickets", async (req, res) => {
  const q = z
    .object({
      status: z.union([ticketStatus, z.enum(["unresolved", "all"])]).optional(),
      q: z.string().trim().max(100).optional().transform((v) => v || undefined),
      overdue: z.enum(["1", "true"]).optional().transform((v) => (v ? true : undefined)),
    })
    .parse(req.query);
  res.json(await listQueue(q));
});
adminRouter.get("/tickets/metrics", async (_req, res) => {
  res.json(await supportMetrics());
});
adminRouter.get("/tickets/:id", async (req, res) => {
  res.json(await getTicketForSupport(idParam(req.params.id, "Ticket")));
});
adminRouter.post("/tickets/:id/messages", async (req, res) => {
  const body = z
    .object({ body: z.string().trim().min(2, "Write a reply").max(5000, "Use 5,000 characters or fewer"), status: z.enum(["in_progress", "awaiting_creator", "resolved"]).default("awaiting_creator") })
    .parse(req.body ?? {});
  res.json(await supportReply(getAdmin(req), idParam(req.params.id, "Ticket"), body.body, body.status));
});
adminRouter.post("/tickets/:id/status", async (req, res) => {
  const { status } = z.object({ status: ticketStatus }).parse(req.body ?? {});
  await setTicketStatus(idParam(req.params.id, "Ticket"), status);
  res.json(await getTicketForSupport(idParam(req.params.id, "Ticket")));
});

// ---------- Audit log ----------
adminRouter.get("/audit", async (req, res) => {
  const q = z
    .object({
      targetType: z.enum(["store", "product", "order", "setting"]).optional(),
      targetId: z.string().max(100).optional(),
      before: z.iso.datetime({ offset: true }).optional(),
    })
    .parse(req.query);
  res.json({
    entries: await listAudit({
      targetType: q.targetType,
      targetId: q.targetId,
      before: q.before ? new Date(q.before) : undefined,
      limit: 100,
    }),
  });
});
