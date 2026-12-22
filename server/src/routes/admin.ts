import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { getAdmin, requireAdmin } from "../middleware/admin.js";
import { HttpError } from "../lib/errors.js";
import { listAudit } from "../services/audit.js";
import { listSettings } from "../services/settings.js";
import {
  blockProduct, getStoreDetail, holdOrder, holdStore, listOrders, listProducts, listStores, overview,
  releaseOrder, releaseStore, unblockProduct, updateSetting,
} from "../services/admin.js";

export const adminRouter = Router();
adminRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
adminRouter.use(requireAuth, requireAdmin);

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

// ---------- Products ----------
adminRouter.get("/products", async (req, res) => {
  const { q, blocked, status } = query.parse(req.query);
  res.json({ products: await listProducts({ q, blocked, status }) });
});
adminRouter.post("/products/:id/block", async (req, res) => {
  const { reason } = reasonBody.parse(req.body ?? {});
  res.json({ product: await blockProduct(getAdmin(req), idParam(req.params.id, "Product"), reason) });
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
