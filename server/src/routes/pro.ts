import { Router } from "express";
import { z } from "zod";
import { ipHash, userAgent } from "../lib/legal.js";
import { getAuth, requireAuth } from "../middleware/auth.js";
import { requireCurrentTerms } from "../services/legal.js";
import { confirmProPayment, planFor, startProPayment } from "../services/pro.js";
import { getOrCreateProfile } from "../services/profiles.js";

export const proRouter = Router();
proRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
}, requireAuth);

// GET /pro → { active, until, prices, open, payments }
proRouter.get("/", async (req, res) => {
  res.json(await planFor(getAuth(req).id));
});

// POST /pro/checkout: { period, price } → { payUrl }
proRouter.post("/checkout", async (req, res) => {
  const auth = getAuth(req);
  const body = z.object({ period: z.enum(["month", "year"]), price: z.number().int().positive() }).parse(req.body ?? {});
  await requireCurrentTerms(auth, { ipHash: ipHash(req), userAgent: userAgent(req) });
  const profile = await getOrCreateProfile(auth);
  res.status(201).json(await startProPayment({ id: profile.id, email: profile.email }, body.period, body.price));
});

// POST /pro/confirm: { reference } → { state }: back from paying
proRouter.post("/confirm", async (req, res) => {
  const { reference } = z.object({ reference: z.string().regex(/^pro-[0-9a-f]{32}$/) }).parse(req.body ?? {});
  res.json({ state: await confirmProPayment(reference, getAuth(req).id) });
});
