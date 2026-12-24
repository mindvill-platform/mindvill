import { createHash } from "node:crypto";
import type { Request } from "express";
import { env } from "../env.js";

/**
 * The current version of each legal document (Addendum A §12). The wording lives in the
 * client (client/src/content/legal); its version strings must match these.
 *
 * To publish new wording: change the text there, then give that document a new version
 * here AND there (today's date is the usual choice). Signed-in creators are asked to accept
 * the new terms or privacy policy the next time they open the dashboard.
 */
export const LEGAL_VERSIONS = {
  terms: "2026-12-22",
  privacy: "2026-12-22",
  refunds: "2026-12-24",
  prohibited: "2026-12-22",
  verification: "2026-12-22",
  cookies: "2026-12-22",
} as const;

export type LegalDocument = keyof typeof LEGAL_VERSIONS;
export const LEGAL_DOCUMENTS = Object.keys(LEGAL_VERSIONS) as LegalDocument[];

/** What a creator accepts at signup (the refund and prohibited-products policies are part of the terms) */
export const SIGNUP_DOCUMENTS: LegalDocument[] = ["terms", "privacy"];
/** What a buyer will accept at checkout */
export const CHECKOUT_DOCUMENTS: LegalDocument[] = ["terms", "privacy", "refunds"];

/**
 * The caller's IP address, salted and hashed: enough to spot one person sending many reports,
 * without keeping the address. On Vercel the client's address is the first x-forwarded-for entry.
 * The website passes the visitor's address on in x-client-ip when it calls the API for them.
 */
export function ipHash(req: Request): string | null {
  const raw =
    (req.headers["x-client-ip"] as string | undefined) ??
    (req.headers["x-forwarded-for"] as string | undefined)?.split(",")[0] ??
    req.socket.remoteAddress;
  const ip = raw?.trim();
  if (!ip) return null;
  const salt = env.supabaseJwtSecret ?? env.supabaseSecretKey ?? env.supabaseUrl;
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

export function userAgent(req: Request): string | null {
  return req.headers["user-agent"]?.slice(0, 300) ?? null;
}
