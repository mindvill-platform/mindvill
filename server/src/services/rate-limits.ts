// Slows down anyone who tries too often: guessing passwords, sending login emails over and over, or
// flooding the AI. Counts live in the database, because every server on Vercel has its own memory.
//
// If a count can't be read or saved, the request goes through and the error is logged. A problem here
// must never lock everyone out, and Supabase and the AI spending limits are still behind it.
import { createHash } from "node:crypto";
import { eq, inArray, lt, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { rateLimits } from "../db/schema.js";
import { env } from "../env.js";
import { HttpError } from "../lib/errors.js";

export type Limit = { name: string; max: number; seconds: number };
const MINUTE = 60;
const HOUR = 3600;

const keyOf = (limit: Limit, who: string) =>
  createHash("sha256").update(`${env.supabaseJwtSecret ?? env.supabaseSecretKey ?? env.supabaseUrl}:${limit.name}:${who}`).digest("hex").slice(0, 40);

/** Counts one try. Returns the seconds to wait when it's over the limit, or 0. One statement, so tries at the same moment all count. */
async function hit(limit: Limit, who: string): Promise<number> {
  const over = sql`${rateLimits.resetsAt} <= now()`;
  const [row] = await db
    .insert(rateLimits)
    .values({ key: keyOf(limit, who), hits: 1, resetsAt: sql`now() + make_interval(secs => ${limit.seconds})` })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        hits: sql`case when ${over} then 1 else ${rateLimits.hits} + 1 end`,
        resetsAt: sql`case when ${over} then excluded.resets_at else ${rateLimits.resetsAt} end`,
      },
    })
    .returning({ hits: rateLimits.hits, wait: sql<number>`ceil(extract(epoch from ${rateLimits.resetsAt} - now()))`.mapWith(Number) });
  // Now and then, clear out windows that have ended
  if (Math.random() < 0.01) await db.delete(rateLimits).where(lt(rateLimits.resetsAt, sql`now()`));
  return row!.hits > limit.max ? Math.max(1, row!.wait) : 0;
}

/** Counts a try against each limit in turn, stopping at the first that's full, so a blocked try doesn't use up the others */
async function firstFull(tries: [Limit, string][]): Promise<number> {
  try {
    for (const [limit, who] of tries) {
      const wait = await hit(limit, who);
      if (wait) return wait;
    }
  } catch (error) {
    console.error("[limits] Couldn't count a try, so it was let through:", error);
  }
  return 0;
}

// ---------- Logging in ----------
export const ACTIONS = ["login", "signup", "magic-link", "reset"] as const;
export type Action = (typeof ACTIONS)[number];

// Many people on MTN, Airtel or a campus network share one address, so the limits per address are high.
// Per email from any address: slow enough to stop guessing, without one attacker shutting the owner out for long.
const LOGIN = {
  address: { name: "login:address", max: 60, seconds: 15 * MINUTE },
  both: { name: "login:both", max: 8, seconds: 15 * MINUTE },
  email: { name: "login:email", max: 30, seconds: HOUR },
};
// These send an email, which costs money and can be used to pester someone
const SENDING = {
  address: { name: "send:address", max: 30, seconds: HOUR },
  email: (action: Action) => ({ name: `send:${action}`, max: 5, seconds: HOUR }),
};

/** Seconds to wait before this can be tried again, or 0. address is null when it isn't known. */
export function tryAction(action: Action, email: string, address: string | null) {
  if (action === "login") {
    return firstFull([
      ...(address ? [[LOGIN.address, address], [LOGIN.both, `${email}:${address}`]] as [Limit, string][] : []),
      [LOGIN.email, email],
    ]);
  }
  return firstFull([...(address ? [[SENDING.address, address]] as [Limit, string][] : []), [SENDING.email(action), email]]);
}

/** They got in, so the try didn't count: only wrong passwords use up the limits */
export async function loggedIn(email: string, address: string | null) {
  try {
    const undo = [keyOf(LOGIN.email, email), ...(address ? [keyOf(LOGIN.address, address)] : [])];
    await db.update(rateLimits).set({ hits: sql`greatest(${rateLimits.hits} - 1, 0)` }).where(inArray(rateLimits.key, undo));
    if (address) await db.delete(rateLimits).where(eq(rateLimits.key, keyOf(LOGIN.both, `${email}:${address}`)));
  } catch (error) {
    console.error("[limits] Couldn't clear the tries after a login:", error);
  }
}

// ---------- The AI builder ----------
// On top of what each creator may spend: these stop scripts, and no one typing should ever meet them
export const AI_LIMITS = {
  message: [{ name: "ai:message", max: 8, seconds: MINUTE }, { name: "ai:message:hour", max: 60, seconds: HOUR }],
  run: [{ name: "ai:run", max: 20, seconds: MINUTE }], // a long answer is carried on by the page itself
  pdf: [{ name: "ai:pdf", max: 20, seconds: MINUTE }],
} satisfies Record<string, Limit[]>;

export async function slowDown(userId: string, limits: Limit[]) {
  const wait = await firstFull(limits.map((limit) => [limit, userId]));
  const minutes = Math.ceil(wait / 60);
  if (wait) throw new HttpError(429, `That's a lot in a short time. Please try again in ${minutes === 1 ? "a minute" : `${minutes} minutes`}.`, "too_fast");
}
