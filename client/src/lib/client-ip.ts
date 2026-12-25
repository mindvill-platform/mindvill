import "server-only";
import { headers } from "next/headers";

/**
 * The visitor's IP address, for the API's abuse limits (it keeps only a hash of it).
 * The API sees the website's server, not the visitor, so the website passes it on.
 * INTERNAL_API_KEY proves the address comes from the website and wasn't made up.
 */
export async function clientIpHeader(): Promise<Record<string, string>> {
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!ip) return {};
  const key = process.env.INTERNAL_API_KEY?.trim();
  return { "x-client-ip": ip, ...(key ? { "x-internal-key": key } : {}) };
}
