// Pro doesn't renew by itself, so once a day we email creators whose plan is ending. Someone with
// courses also hears before and after those close to new lessons and students (see teaching.ts).
import { and, eq, gt, lt, or, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { proReminders, profiles } from "../db/schema.js";
import { env } from "../env.js";
import { plainHtml, sendEmails } from "../lib/email.js";
import { longDay, proOnSale } from "./pro.js";
import { GRACE_DAYS, graceEnds } from "./teaching.js";

const DAY = 86_400_000;
const BATCH = 100; // the most our email service takes in one call
const MAX_A_RUN = 1000; // the rest go out the next day
type Stage = "ending" | "ended" | "closing" | "closed";

/** Which email fits now. Null: nothing to say. */
function stageOf(proUntil: Date, hasCourses: boolean, now: number): Stage | null {
  const days = (now - proUntil.getTime()) / DAY; // since it ended; negative before
  if (days < -3) return null;
  if (days < 0) return "ending";
  if (days < GRACE_DAYS - 3) return "ended";
  if (!hasCourses || days >= GRACE_DAYS + 7) return null;
  return days < GRACE_DAYS ? "closing" : "closed";
}

function message(stage: Stage, proUntil: Date, hasCourses: boolean, name: string | null) {
  const ends = longDay.format(proUntil);
  const closes = longDay.format(graceEnds(proUntil));
  const pro = `${env.brandName} Pro`;
  const kept = "Your lessons are all saved, you can still see them, and students who paid keep their course.";
  const words: Record<Stage, [subject: string, ...lines: string[]]> = {
    ending: [
      `Your Pro plan ends on ${ends}`,
      `Your ${pro} plan ends on ${ends}. It doesn't renew by itself, so you won't be charged unless you choose to pay again.`,
      hasCourses
        ? `To keep adding lessons and taking new students, add more time. If you don't, your courses stay open for ${GRACE_DAYS} more days, until ${closes}.`
        : "To keep the AI product builder and the Academy, add more time. Your store and your products work the same without it.",
    ],
    ended: [
      "Your Pro plan has ended",
      `Your ${pro} plan ended on ${ends}.`,
      hasCourses
        ? `You can still add lessons and take new students until ${closes}. After that you'll need Pro again. ${kept}`
        : "The AI product builder and the Academy are closed for now. Your store and your products work the same, and nothing you made is lost.",
    ],
    closing: [
      `Your courses close to new students on ${closes}`,
      `Your ${pro} plan ended on ${ends}. From ${closes} you won't be able to add or change lessons, or take new students, until you go Pro again.`,
      kept,
    ],
    closed: [
      "Your courses are closed to new students",
      `Your ${pro} plan ended on ${ends}, so your courses aren't taking new students, and you can't add or change lessons.`,
      `${kept} Everything opens again as soon as you go Pro.`,
    ],
  };
  const [subject, ...lines] = words[stage];
  const text = [
    name ? `Hi ${name.trim().split(/\s+/)[0]},` : "Hi,",
    ...lines,
    `${stage === "ending" ? "Add more time" : "Go Pro again"}: ${env.siteUrl}/dashboard/pro`,
    `Questions? Email ${env.supportEmail}.`,
  ].join("\n\n");
  return { subject, text, html: plainHtml(text) };
}

export async function sendProReminders(now = Date.now()) {
  // Nothing they could do about it, so don't write
  if (!(await proOnSale())) return { sent: 0, failed: 0 };
  const people = await db
    .select({
      id: profiles.id, email: profiles.email, name: profiles.fullName, proUntil: profiles.proUntil,
      hasCourses: sql<boolean>`exists (select 1 from products p join stores s on p.store_id = s.id where s.owner_id = "profiles"."id" and p.kind = 'course')`,
      had: sql<Stage[]>`array(select r.stage from pro_reminders r where r.user_id = "profiles"."id" and r.pro_until = "profiles"."pro_until")`,
    })
    .from(profiles)
    .where(and(gt(profiles.proUntil, new Date(now - (GRACE_DAYS + 7) * DAY)), lt(profiles.proUntil, new Date(now + 3 * DAY))))
    .orderBy(profiles.proUntil);

  const due = people
    .flatMap((p) => {
      const stage = stageOf(p.proUntil!, p.hasCourses, now);
      return stage && !p.had.includes(stage) ? [{ ...p, proUntil: p.proUntil!, stage }] : [];
    })
    .slice(0, MAX_A_RUN);

  let sent = 0, failed = 0;
  for (let i = 0; i < due.length; i += BATCH) {
    const batch = due.slice(i, i + BATCH);
    // Written down first, so two runs at once can't both send them. Taken back if they don't go.
    const claimed = await db.insert(proReminders).values(batch.map((p) => ({ userId: p.id, proUntil: p.proUntil, stage: p.stage }))).onConflictDoNothing().returning();
    const mine = batch.filter((p) => claimed.some((c) => c.userId === p.id));
    if ((await sendEmails(mine.map((p) => ({ to: p.email, ...message(p.stage, p.proUntil, p.hasCourses, p.name) })))) === mine.length) sent += mine.length;
    else {
      failed += mine.length;
      await db.delete(proReminders).where(or(...claimed.map((c) => and(eq(proReminders.userId, c.userId), eq(proReminders.proUntil, c.proUntil), eq(proReminders.stage, c.stage)))));
    }
  }
  return { sent, failed };
}
