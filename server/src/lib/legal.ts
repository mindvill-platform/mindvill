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
  terms: "2026-12-27",
  privacy: "2026-12-29",
  refunds: "2026-12-27",
  prohibited: "2026-12-27",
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
export function fromWebsite(req: Request): boolean {
  if (!env.internalApiKey) return true;
  const key = req.headers["x-internal-key"];
  const ok = typeof key === "string" && timingSafeEqual(sha(key), sha(env.internalApiKey));
  if (!ok && req.headers["x-client-ip"]) console.warn("[limits] x-client-ip without the right key. If this is the website, INTERNAL_API_KEY differs between the two projects.");
  return ok;
}

/** 2001:db8:1:2:3:4:5:6 → 2001:db8:1:2 */
function ipv6Block(ip: string): string {
  const [head, tail] = ip.toLowerCase().split("::") as [string, string?];
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const zeros = tail === undefined ? [] : Array<string>(Math.max(0, 8 - start.length - end.length)).fill("0");
  return [...start, ...zeros, ...end].slice(0, 4).map((part) => part.replace(/^0+(?=.)/, "")).join(":");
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
  // One home or phone has a whole block of IPv6 addresses (a /64), so the block counts as one
  const from = ip.includes(":") && !ip.includes(".") ? ipv6Block(ip) : ip.replace(/^::ffff:/i, "");
  const salt = env.supabaseJwtSecret ?? env.supabaseSecretKey ?? env.supabaseUrl;
  return createHash("sha256").update(`${salt}:${from}`).digest("hex").slice(0, 32);
}

export function userAgent(req: Request): string | null {
  return req.headers["user-agent"]?.slice(0, 300) ?? null;
}
