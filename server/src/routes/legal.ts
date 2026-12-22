import { Router } from "express";
import { z } from "zod";
import { requireAuth, getAuth } from "../middleware/auth.js";
import { ipHash, LEGAL_DOCUMENTS, LEGAL_VERSIONS, userAgent, type LegalDocument } from "../lib/legal.js";
import { acceptLegal, legalStatus } from "../services/legal.js";

export const legalRouter = Router();

// GET /legal/versions: public, the current version of each document
legalRouter.get("/versions", (_req, res) => {
  res.set("Cache-Control", "public, max-age=60");
  res.json({ versions: LEGAL_VERSIONS });
});

legalRouter.use(requireAuth, (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// GET /legal/status: what the signed-in creator still needs to accept
legalRouter.get("/status", async (req, res) => {
  res.json(await legalStatus(getAuth(req), { ipHash: ipHash(req), userAgent: userAgent(req) }));
});

const acceptBody = z.object({
  documents: z
    .array(z.object({ document: z.enum(LEGAL_DOCUMENTS as [LegalDocument, ...LegalDocument[]]), version: z.string().min(1).max(40) }))
    .min(1)
    .max(LEGAL_DOCUMENTS.length),
});

// POST /legal/accept: { documents: [{ document: "terms", version: "2026-12-22" }, …] }
legalRouter.post("/accept", async (req, res) => {
  const { documents } = acceptBody.parse(req.body ?? {});
  res.json(await acceptLegal(getAuth(req), documents, { ipHash: ipHash(req), userAgent: userAgent(req) }));
});
