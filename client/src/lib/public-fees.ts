import "server-only";
import { cacheLife } from "next/cache";
import type { FeeConfig } from "./fees";

export type PublicFees = { config: FeeConfig; processing: FeeConfig };

// What a new Mindvill starts with (server/src/services/settings.ts), in case the API can't be reached
const DEFAULTS: PublicFees = {
  config: { percent: 2.75, flat: 0, cap: 500_000 },
  processing: { percent: 1.5, flat: 10_000, cap: 200_000, flatFrom: 250_000 },
};

/** Today's fee rates from the admin settings, so the home page never quotes an old one for long. */
export async function getPublicFees(): Promise<PublicFees> {
  "use cache";
  try {
    const base = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
    const res = await fetch(`${base}/public/fees`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const fees = (await res.json()) as PublicFees;
    cacheLife("hours");
    return fees;
  } catch (error) {
    console.error("[fees] Couldn't load the public fee rates, using the defaults:", error);
    cacheLife("minutes"); // try again soon
    return DEFAULTS;
  }
}
