import { createHash, timingSafeEqual } from "node:crypto";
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
  privacy: "2026-12-25",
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

const sha = (v: string) => createHash("sha256").update(v).digest();

/** Until INTERNAL_API_KEY is set, the header is believed as it is (see DEPLOY.md). */
function fromWebsite(req: Request): boolean {
  if (!env.internalApiKey) return true;
  const key = req.headers["x-internal-key"];
  const ok = typeof key === "string" && timingSafeEqual(sha(key), sha(env.internalApiKey));
  if (!ok && req.headers["x-client-ip"]) console.warn("[limits] x-client-ip without the right key. If this is the website, INTERNAL_API_KEY differs between the two projects.");
  return ok;
}

/**
 * The caller's IP address, salted and hashed: enough to spot one person sending many reports,
 * without keeping the address. On Vercel the client's address is the first x-forwarded-for entry.
 * The website passes the visitor's address on in x-client-ip when it calls the API for them.
 * That header is believed only with the key the two share, or anyone could invent addresses.
 */
export function ipHash(req: Request): string | null {
  const raw =
    (fromWebsite(req) ? (req.headers["x-client-ip"] as string | undefined) : undefined) ??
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
