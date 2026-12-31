// The Pro plan. A creator pays for a month or a year at a time; nothing renews by itself, so bank
// transfer and USSD work and nobody is charged by surprise. profiles.pro_until says how long Pro
// lasts, and paying early adds to the time left. Prices are admin settings: ₦0 means not on sale.
import { randomBytes } from "node:crypto";
import { and, count, desc, eq, gt, ne, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { proPayments, profiles, stores, type ProPayment } from "../db/schema.js";
import { env } from "../env.js";
import { alertTeam } from "../lib/alerts.js";
import { addMonths } from "../lib/dates.js";
import { formatNaira, plainHtml, sendEmail } from "../lib/email.js";
import { HttpError } from "../lib/errors.js";
import { takeTurns } from "../lib/limit.js";
import { paystackProvider, paystackReady, refundedAmount, startPayment, verifyPayment } from "../lib/paystack.js";
import { academyIsOpen } from "./academy.js";
import { recordAudit, type Actor } from "./audit.js";
import { builderOpen } from "./builder.js";
import { getSetting } from "./settings.js";
import { courseCount, teachingFor } from "./teaching.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type ProPeriod = "month" | "year";
const MAX_STARTS_PER_HOUR = 20;
export const longDay = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });

async function prices() {
  return { month: await getSetting("pro.ngn.monthly"), year: await getSetting("pro.ngn.yearly") };
}

const isActive = (until: Date | null) => until !== null && until > new Date();

async function history(userId: string) {
  return db
    .select({
      id: proPayments.id, period: proPayments.period, amount: proPayments.amount, status: proPayments.status,
      reference: proPayments.paymentReference, paidAt: proPayments.paidAt, startsAt: proPayments.startsAt, endsAt: proPayments.endsAt,
    })
    .from(proPayments)
    .where(and(eq(proPayments.userId, userId), ne(proPayments.status, "pending")))
    .orderBy(desc(proPayments.paidAt))
    .limit(50);
}

/** Whether creators can buy Pro right now */
export async function proOnSale() {
  const { month, year } = await prices();
  return paystackReady && Boolean(month || year);
}

/** The creator's plan. Periods with a price are the ones on sale. */
export async function planFor(userId: string) {
  const [profile] = await db.select({ proUntil: profiles.proUntil }).from(profiles).where(eq(profiles.id, userId));
  const until = profile?.proUntil ?? null;
  const { month, year } = await prices();
  const teaching = await teachingFor(userId);
  return {
    active: isActive(until),
    until,
    prices: { month: month || null, year: year || null },
    open: paystackReady && Boolean(month || year),
    builder: await builderOpen(), // the AI product builder is switched on
    payments: await history(userId),
    academy: await academyIsOpen(),
    // Their own courses: how many, and when they close to new lessons and students (after the grace)
    courses: { count: await courseCount(userId), allowed: teaching.allowed, closeAt: teaching.until },
  };
}

export async function startProPayment(user: { id: string; email: string }, period: ProPeriod, shownPrice: number) {
  const amount = (await prices())[period];
  if (!paystackReady || !amount) throw new HttpError(409, "This plan isn't on sale right now", "plan_closed");
  if (amount !== shownPrice) throw new HttpError(409, "The price has just changed. Reload the page to see the new one.", "price_changed");
  const [store] = await db.select({ heldAt: stores.heldAt }).from(stores).where(eq(stores.ownerId, user.id));
  if (!store) throw new HttpError(409, "Create your store first", "no_store");
  if (store.heldAt) throw new HttpError(403, "Your store is on hold. Sort that out before paying for Pro.", "store_held");

  const reference = `pro-${randomBytes(16).toString("hex")}`;
  await db.transaction(async (tx) => {
    await takeTurns(tx, `pro-start:${user.id}`);
    const [recent] = await tx
      .select({ n: count() })
      .from(proPayments)
      .where(and(eq(proPayments.userId, user.id), gt(proPayments.createdAt, new Date(Date.now() - 3_600_000))));
    if ((recent?.n ?? 0) >= MAX_STARTS_PER_HOUR) throw new HttpError(429, "Too many tries. Please wait a while and try again.", "too_many_checkouts");
    await tx.insert(proPayments).values({ userId: user.id, period, amount, provider: paystackProvider, paymentReference: reference });
  });
  const payUrl = await startPayment({ email: user.email, amount, reference, callbackUrl: `${env.siteUrl}/dashboard/pro` });
  return { payUrl };
}

async function byReference(reference: string) {
  const [row] = await db.select().from(proPayments).where(eq(proPayments.paymentReference, reference));
  return row ?? null;
}

export type ProPaymentState = "paid" | "pending" | "failed" | "refunded" | "unknown";

/** Asks Paystack about a payment and, if it went through, adds the time. Safe to repeat. */
export async function confirmProPayment(reference: string, userId?: string): Promise<ProPaymentState> {
  const payment = await byReference(reference);
  if (!payment || (userId && payment.userId !== userId)) return "unknown";
  if (payment.status !== "pending") return payment.status;

  const tx = await verifyPayment(reference);
  if (tx?.status === "failed" || tx?.status === "abandoned") return "failed";
  if (tx?.status !== "success") return "pending";
  if (tx.reference !== reference || tx.currency !== "NGN" || tx.amount !== payment.amount) {
    throw new HttpError(409, `Pro payment ${reference} doesn't match: ${tx.amount} ${tx.currency}, expected ${payment.amount}`, "payment_mismatch");
  }
  const until = await addTime(payment, tx.paid_at ? new Date(tx.paid_at) : new Date());
  if (until) await sendReceipt(payment, until);
  return "paid";
}

/** Locks the profile first (as every change to pro_until does), so two payments at once both count. */
async function addTime(payment: ProPayment, paidAt: Date): Promise<Date | null> {
  return db.transaction(async (tx) => {
    const current = await lockProfile(tx, payment.userId);
    const now = new Date();
    const startsAt = current && current > now ? current : now;
    const endsAt = addMonths(startsAt, payment.period === "year" ? 12 : 1);
    const [updated] = await tx
      .update(proPayments)
      .set({ status: "paid", paidAt, startsAt, endsAt })
      .where(and(eq(proPayments.id, payment.id), eq(proPayments.status, "pending")))
      .returning();
    if (!updated) return null; // another request recorded it first
    await tx.update(profiles).set({ proUntil: endsAt }).where(eq(profiles.id, payment.userId));
    return endsAt;
  });
}

async function lockProfile(tx: Tx, userId: string) {
  const [row] = await tx.select({ proUntil: profiles.proUntil }).from(profiles).where(eq(profiles.id, userId)).for("update");
  if (!row) throw new HttpError(404, "Account not found", "not_found");
  return row.proUntil;
}

async function sendReceipt(payment: ProPayment, until: Date) {
  const [profile] = await db.select({ email: profiles.email }).from(profiles).where(eq(profiles.id, payment.userId));
  const text = `Thank you. You paid ${formatNaira(payment.amount)} for one ${payment.period} of ${env.brandName} Pro.\n\nYour Pro plan runs until ${longDay.format(until)}. It doesn't renew by itself: you choose when to pay again. Pro payments aren't refundable.\n\nReference: ${payment.paymentReference}\nQuestions? Email ${env.supportEmail}.`;
  await sendEmail({
    to: profile!.email,
    subject: `You're on ${env.brandName} Pro`,
    text,
    html: plainHtml(text),
  });
}

/** A refund made in Paystack's dashboard: takes back whatever is left of the time it paid for. */
export async function syncProRefund(reference: string) {
  const found = await byReference(reference);
  if (!found || found.status === "refunded") return;
  if (found.status === "pending") await confirmProPayment(reference); // the payment's own webhook never arrived
  const paystack = await verifyPayment(reference);
  if (!paystack) return;
  if (paystack.status !== "reversed" && (await refundedAmount(paystack.id)) < found.amount) {
    await alertTeam(`Partial refund on ${reference}`, "A Pro payment was partly refunded. The creator keeps their Pro time; end it from their store's admin page if needed.");
    return;
  }
  await db.transaction(async (tx) => {
    const current = await lockProfile(tx, found.userId);
    const [payment] = await tx
      .update(proPayments)
      .set({ status: "refunded", refundedAt: new Date() })
      .where(and(eq(proPayments.id, found.id), ne(proPayments.status, "refunded")))
      .returning();
    if (!payment?.startsAt || !payment.endsAt || !current) return;
    const unused = payment.endsAt.getTime() - Math.max(payment.startsAt.getTime(), Date.now());
    if (unused > 0) await tx.update(profiles).set({ proUntil: new Date(current.getTime() - unused) }).where(eq(profiles.id, found.userId));
  });
}

// ---------- Admin ----------

/** Pro payments and members, for the admin overview. Test payments aren't money. */
export async function proOverview() {
  const [members] = await db.select({ n: count() }).from(profiles).where(gt(profiles.proUntil, new Date()));
  const [paid] = await db
    .select({ total: sql<number>`coalesce(sum(${proPayments.amount}), 0)`.mapWith(Number) })
    .from(proPayments)
    .where(and(eq(proPayments.status, "paid"), eq(proPayments.provider, "paystack")));
  return { members: members?.n ?? 0, paid: paid?.total ?? 0 };
}

async function storeOwner(tx: Tx, storeId: string) {
  const [store] = await tx.select({ ownerId: stores.ownerId }).from(stores).where(eq(stores.id, storeId));
  if (!store) throw new HttpError(404, "Store not found", "not_found");
  return store.ownerId;
}

/** Gives a creator free Pro days, on top of any time they have. */
export async function givePro(actor: Actor, storeId: string, days: number, reason: string) {
  return db.transaction(async (tx) => {
    const ownerId = await storeOwner(tx, storeId);
    const current = await lockProfile(tx, ownerId);
    const until = new Date(Math.max(current?.getTime() ?? 0, Date.now()) + days * 86_400_000);
    await tx.update(profiles).set({ proUntil: until }).where(eq(profiles.id, ownerId));
    await recordAudit(tx, actor, { action: "store.pro_give", targetType: "store", targetId: storeId, reason, details: { days, until } });
    return { until };
  });
}

/** Ends Pro now. Doesn't refund anything. */
export async function endPro(actor: Actor, storeId: string, reason: string) {
  return db.transaction(async (tx) => {
    const ownerId = await storeOwner(tx, storeId);
    const current = await lockProfile(tx, ownerId);
    if (!isActive(current)) throw new HttpError(409, "This creator isn't on Pro", "not_pro");
    const now = new Date();
    await tx.update(profiles).set({ proUntil: now }).where(eq(profiles.id, ownerId));
    // Their paid time is over too, so refunding it later can't eat into time bought after this
    await tx
      .update(proPayments)
      .set({ startsAt: sql`least(${proPayments.startsAt}, ${now.toISOString()}::timestamptz)`, endsAt: now })
      .where(and(eq(proPayments.userId, ownerId), gt(proPayments.endsAt, now)));
    await recordAudit(tx, actor, { action: "store.pro_end", targetType: "store", targetId: storeId, reason, details: { previousUntil: current } });
    return { until: now };
  });
}
