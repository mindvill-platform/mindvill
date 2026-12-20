import { Router } from "express";
import { z } from "zod";
import { requireAuth, getAuth } from "../middleware/auth.js";
import { HttpError } from "../lib/errors.js";
import {
  createManualOrder, listStoreOrders, resendDeliveryEmail, restoreOrder, revokeOrder,
} from "../services/orders.js";

// The seller's orders. Everything here needs a signed-in seller.
export const ordersRouter = Router();
ordersRouter.use(requireAuth);

const MAX_AMOUNT_KOBO = 1_000_000_000; // ₦10,000,000

const manualOrderInput = z.object({
  productId: z.uuid("Pick a product"),
  // Trim first: emails copied from WhatsApp often carry spaces
  buyerEmail: z.string().trim().toLowerCase().max(254).pipe(z.email("Enter the buyer's email address")),
  buyerName: z.string().trim().max(100, "Use 100 characters or fewer").nullable().optional().transform((v) => v || null),
  amount: z.number().int("Amount must be in kobo (a whole number)").min(0).max(MAX_AMOUNT_KOBO, "The highest amount is ₦10,000,000").default(0),
  note: z.string().trim().max(300, "Use 300 characters or fewer").nullable().optional().transform((v) => v || null),
  sendEmail: z.boolean().default(true),
});

function orderId(req: { params: Record<string, string | undefined> }) {
  const parsed = z.uuid().safeParse(req.params.orderId);
  if (!parsed.success) throw new HttpError(404, "Order not found", "not_found");
  return parsed.data;
}

// GET /orders: the store's orders, newest first, with totals
ordersRouter.get("/", async (req, res) => {
  res.json(await listStoreOrders(getAuth(req).id));
});

// POST /orders/manual: give a buyer access (paid by transfer, a gift…)
ordersRouter.post("/manual", async (req, res) => {
  const input = manualOrderInput.parse(req.body ?? {});
  res.status(201).json(await createManualOrder(getAuth(req).id, input));
});

// POST /orders/:orderId/resend: email the download link again
ordersRouter.post("/:orderId/resend", async (req, res) => {
  res.json(await resendDeliveryEmail(getAuth(req).id, orderId(req)));
});

// POST /orders/:orderId/revoke and /restore: take access away from a manual order, or give it back
ordersRouter.post("/:orderId/revoke", async (req, res) => {
  await revokeOrder(getAuth(req).id, orderId(req));
  res.status(204).end();
});
ordersRouter.post("/:orderId/restore", async (req, res) => {
  await restoreOrder(getAuth(req).id, orderId(req));
  res.status(204).end();
});
