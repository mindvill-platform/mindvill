import express, { Router } from "express";
import { z } from "zod";
import { HttpError } from "../lib/errors.js";
import { ipHash, userAgent } from "../lib/legal.js";
import { validSignature } from "../lib/paystack.js";
import { optionalAuth } from "../middleware/auth.js";
import { confirmPayment, handleWebhook, startCheckout } from "../services/checkout.js";
import { getOrCreateProfile } from "../services/profiles.js";

// Public: buyers don't need an account
export const checkoutRouter = Router();
checkoutRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// POST /checkout: { productId, email, name, total } → { payUrl } or, for a free product, { token }
checkoutRouter.post("/", optionalAuth, async (req, res) => {
  const body = z
    .object({
      productId: z.uuid(),
      email: z.email("Enter a valid email address").trim().toLowerCase().max(254),
      name: z.string().trim().max(100, "Use 100 characters or fewer").nullish().transform((v) => v || null),
      total: z.number().int().min(0),
    })
    .parse(req.body ?? {});
  const profile = req.auth ? await getOrCreateProfile(req.auth).catch(() => null) : null;
  res.status(201).json(await startCheckout({ ...body, userId: profile?.id ?? null, ipHash: ipHash(req), userAgent: userAgent(req) }));
});

// POST /checkout/confirm: { reference }: the customer is back from paying
checkoutRouter.post("/confirm", async (req, res) => {
  const { reference } = z.object({ reference: z.string().regex(/^mv-[0-9a-f]{32}$/) }).parse(req.body ?? {});
  res.json(await confirmPayment(reference));
});

// POST /webhooks/paystack. Mounted before the JSON parser: the signature covers the exact bytes.
export const webhooksRouter = Router();
webhooksRouter.post("/paystack", express.raw({ type: "*/*", limit: "1mb" }), async (req, res) => {
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  if (!validSignature(raw, { current: req.get("paystack-signature"), legacy: req.get("x-paystack-signature") })) {
    throw new HttpError(401, "Invalid signature", "invalid_signature");
  }
  let event: unknown;
  try {
    event = JSON.parse(raw.toString("utf8"));
  } catch {
    throw new HttpError(400, "Invalid JSON", "invalid_json");
  }
  await handleWebhook(event as Parameters<typeof handleWebhook>[0]);
  res.json({ received: true });
});
