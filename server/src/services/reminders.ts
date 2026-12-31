// Pro doesn't renew by itself, so once a day we email creators whose plan is ending. Someone with
// courses or a community also hears before and after those close to changes and new people (see teaching.ts).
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
function stageOf(proUntil: Date, hasPeople: boolean, now: number): Stage | null {
  const days = (now - proUntil.getTime()) / DAY; // since it ended; negative before
  if (days < -3) return null;
  if (days < 0) return "ending";
  if (days < GRACE_DAYS - 3) return "ended";
  if (!hasPeople || days >= GRACE_DAYS + 7) return null;
  return days < GRACE_DAYS ? "closing" : "closed";
}

type Owns = { courses: boolean; community: boolean };

function message(stage: Stage, proUntil: Date, { courses, community }: Owns, name: string | null) {
  const ends = longDay.format(proUntil);
  const closes = longDay.format(graceEnds(proUntil));
  const pro = `${env.brandName} Pro`;
  const both = courses && community;
  const theirs = both ? "our courses and community" : courses ? "our courses" : community ? "our community" : null; // "y" or "Y" goes in front
  const s = courses ? "" : "s"; // courses stay, a community stays
  const people = community ? "people" : "students";
  const kept = [courses && "Your pages are all saved, and students keep the courses they have.", community && "Members can still read everything in your community."].filter(Boolean).join(" ");
  const stops = [courses && "you can't change your courses or take new students", community && "nobody can post in your community or join it"].filter(Boolean).join(", and ");
  const words: Record<Stage, [subject: string, ...lines: string[]]> = {
    ending: [
      `Your Pro plan ends on ${ends}`,
      `Your ${pro} plan ends on ${ends}. It doesn't renew by itself, so you won't be charged unless you choose to pay again.`,
      theirs
        ? `If you don't add more time, y${theirs} stay${s} open for ${GRACE_DAYS} more days, until ${closes}.`
        : `To keep ${env.brandName} AI, add more time. Your store, your products and the Academy work the same without it.`,
    ],
    ended: [
      "Your Pro plan has ended",
      `Your ${pro} plan ended on ${ends}.`,
      theirs
        ? `Y${theirs} stay${s} open until ${closes}. After that you'll need Pro again. ${kept}`
        : `${env.brandName} AI is closed for now. Your store, your products and the Academy work the same, and nothing you made is lost.`,
    ],
    closing: [
      `Y${theirs} close${s} to new ${people} on ${closes}`,
      `Your ${pro} plan ended on ${ends}. From ${closes}, ${stops}, until you go Pro again.`,
      kept,
    ],
    closed: [
      `Y${theirs} ${courses ? "are" : "is"} closed to new ${people}`,
      `Your ${pro} plan ended on ${ends}. For now, ${stops}.`,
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
      hasCommunity: sql<boolean>`exists (select 1 from communities c join stores s on c.store_id = s.id where s.owner_id = "profiles"."id")`,
      had: sql<Stage[]>`array(select r.stage from pro_reminders r where r.user_id = "profiles"."id" and r.pro_until = "profiles"."pro_until")`,
    })
    .from(profiles)
    .where(and(gt(profiles.proUntil, new Date(now - (GRACE_DAYS + 7) * DAY)), lt(profiles.proUntil, new Date(now + 3 * DAY))))
    .orderBy(profiles.proUntil);

  const due = people
    .flatMap((p) => {
      const stage = stageOf(p.proUntil!, p.hasCourses || p.hasCommunity, now);
      return stage && !p.had.includes(stage) ? [{ ...p, proUntil: p.proUntil!, stage }] : [];
    })
    .slice(0, MAX_A_RUN);

  let sent = 0, failed = 0;
  for (let i = 0; i < due.length; i += BATCH) {
    const batch = due.slice(i, i + BATCH);
    // Written down first, so two runs at once can't both send them. Taken back if they don't go.
    const claimed = await db.insert(proReminders).values(batch.map((p) => ({ userId: p.id, proUntil: p.proUntil, stage: p.stage }))).onConflictDoNothing().returning();
    const mine = batch.filter((p) => claimed.some((c) => c.userId === p.id));
    if ((await sendEmails(mine.map((p) => ({ to: p.email, ...message(p.stage, p.proUntil, { courses: p.hasCourses, community: p.hasCommunity }, p.name) })))) === mine.length) sent += mine.length;
    else {
      failed += mine.length;
      await db.delete(proReminders).where(or(...claimed.map((c) => and(eq(proReminders.userId, c.userId), eq(proReminders.proUntil, c.proUntil), eq(proReminders.stage, c.stage)))));
    }
  }
  return { sent, failed };
}
