// Making and selling courses is part of Pro. When Pro ends, the creator has a week's grace, and after
// that can't add or change lessons or take new students. What they've made stays, they can still see
// it, and students who paid keep it for good: nothing on the student's side looks at this file.
import { and, count, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { products, profiles, stores } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";

export const GRACE_DAYS = 7;
const GRACE = GRACE_DAYS * 86_400_000;

export const graceEnds = (proUntil: Date) => new Date(proUntil.getTime() + GRACE);

/** until: when their courses close to new lessons and students. Null: they were never on Pro. */
export async function teachingFor(userId: string) {
  const [profile] = await db.select({ proUntil: profiles.proUntil, role: profiles.role }).from(profiles).where(eq(profiles.id, userId));
  const until = profile?.proUntil ? graceEnds(profile.proUntil) : null;
  return { allowed: profile?.role === "admin" || (until !== null && until > new Date()), until };
}

export async function requireTeaching(userId: string) {
  const { allowed, until } = await teachingFor(userId);
  if (allowed) return;
  throw new HttpError(
    403,
    until ? "Your Pro plan has ended, so your courses are closed to changes and new students. Go Pro again to carry on." : "Online courses are part of Pro",
    "pro_required",
  );
}

export async function courseCount(userId: string) {
  const [row] = await db
    .select({ n: count() })
    .from(products)
    .innerJoin(stores, eq(products.storeId, stores.id))
    .where(and(eq(stores.ownerId, userId), eq(products.kind, "course")));
  return row?.n ?? 0;
}
