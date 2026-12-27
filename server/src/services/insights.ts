// What a creator sees on their dashboard home: how sales went over a period, next to the period before.
//
// "Earned" is what the creator keeps: their share after fees for sales through checkout, and the
// whole amount for a bank transfer they recorded by hand. Refunded and revoked orders are left out.
// Customers brought over by a CSV import are too: they bought somewhere else.
import { and, desc, eq, gt, gte, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import { db } from "../db/index.js";
import { downloads, orders, products } from "../db/schema.js";

export const INSIGHT_RANGES = ["7d", "30d", "90d", "12m"] as const;
export const INSIGHT_SOURCES = ["all", "online", "manual"] as const;
export type InsightRange = (typeof INSIGHT_RANGES)[number];
export type InsightSource = (typeof INSIGHT_SOURCES)[number];

const DAY = 86_400_000;
const LAGOS = 3_600_000; // UTC+1 all year

/** A Lagos calendar date as UTC midnight of that date, so the arithmetic is plain UTC arithmetic */
const lagosDay = (t: Date) => Math.floor((t.getTime() + LAGOS) / DAY) * DAY;
const startOf = (day: number) => new Date(day - LAGOS);
const iso = (day: number) => new Date(day).toISOString().slice(0, 10);

/**
 * The period and the one before it, both up to the same point: at noon, today is compared with a
 * day that also stops at noon. Buckets are days, or calendar months for "12m".
 */
export function periods(range: InsightRange, now: Date) {
  const today = lagosDay(now);
  if (range === "12m") {
    const d = new Date(today);
    const month = (back: number) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1);
    // A year ago now. 29 February has no such day, so it becomes the end of the 28th.
    const ago = new Date(now.getTime() + LAGOS);
    const m = ago.getUTCMonth();
    ago.setUTCFullYear(ago.getUTCFullYear() - 1);
    if (ago.getUTCMonth() !== m) ago.setTime(Date.UTC(ago.getUTCFullYear(), ago.getUTCMonth(), 1));
    return {
      unit: "month" as const,
      buckets: Array.from({ length: 12 }, (_, i) => iso(month(11 - i))),
      previousBuckets: Array.from({ length: 12 }, (_, i) => iso(month(23 - i))),
      from: startOf(month(11)),
      previousFrom: startOf(month(23)),
      previousTo: new Date(ago.getTime() - LAGOS),
    };
  }
  const days = parseInt(range, 10);
  const first = today - (days - 1) * DAY;
  return {
    unit: "day" as const,
    buckets: Array.from({ length: days }, (_, i) => iso(first + i * DAY)),
    previousBuckets: Array.from({ length: days }, (_, i) => iso(first + (i - days) * DAY)),
    from: startOf(first),
    previousFrom: startOf(first - days * DAY),
    previousTo: new Date(now.getTime() - days * DAY),
  };
}

// amount is 0 for gifts and free products: those are copies, not sales
const earned = sql`case when ${orders.source} = 'checkout' then coalesce(${orders.creatorNet}, 0) else ${orders.amount} end`;
const isSale = sql`${orders.amount} > 0`;
const num = (q: SQL) => sql<number>`${q}`.mapWith(Number);

export async function storeInsights(storeId: string, range: InsightRange, source: InsightSource, now = new Date()) {
  const p = periods(range, now);
  const counted = and(eq(orders.storeId, storeId), eq(orders.status, "paid"), isNull(orders.importId));
  const mine = and(counted, source === "all" ? undefined : eq(orders.source, source === "online" ? "checkout" : "manual"));
  const current = and(mine, gte(orders.paidAt, p.from));
  const previous = and(mine, gte(orders.paidAt, p.previousFrom), lt(orders.paidAt, p.previousTo));
  const day = sql<string>`to_char(${orders.paidAt} at time zone 'Africa/Lagos', 'YYYY-MM-DD')`;
  const isCurrent = sql`${orders.paidAt} >= ${p.from.toISOString()}::timestamptz`;

  const [daily, people, byProduct, latest, [fetched], hours, [ever]] = await Promise.all([
    db
      .select({
        day, isCurrent: sql<boolean>`${isCurrent}`,
        earned: num(sql`coalesce(sum(${earned}), 0)`),
        sales: num(sql`count(*) filter (where ${isSale})`),
        free: num(sql`count(*) filter (where not ${isSale})`),
      })
      .from(orders)
      .where(or(current, previous))
      .groupBy(sql`1`, sql`2`),
    db
      .select({
        isCurrent: sql<boolean>`${isCurrent}`,
        customers: num(sql`count(distinct ${orders.buyerEmail})`),
        // Named in full: a bare column in the inner query would mean the inner table's
        returning: num(sql`count(distinct ${orders.buyerEmail}) filter (where exists (
          select 1 from ${orders} earlier where earlier.store_id = ${storeId} and earlier.buyer_email = orders.buyer_email
          and earlier.status = 'paid' and earlier.amount > 0 and earlier.import_id is null and earlier.paid_at < orders.paid_at))`),
      })
      .from(orders)
      .where(and(or(current, previous), isSale))
      .groupBy(sql`1`),
    db
      .select({
        id: products.id, title: products.title, coverImageUrl: products.coverImageUrl,
        earned: num(sql`coalesce(sum(${earned}), 0)`),
        sales: num(sql`count(*) filter (where ${isSale})`),
        free: num(sql`count(*) filter (where not ${isSale})`),
      })
      .from(orders)
      .innerJoin(products, eq(orders.productId, products.id))
      .where(current)
      .groupBy(products.id)
      .orderBy(desc(sql`4`), desc(sql`5`), desc(sql`6`), products.title)
      .limit(50),
    db
      .select({
        id: orders.id, productTitle: products.title, buyerName: orders.buyerName, buyerEmail: orders.buyerEmail,
        source: orders.source, paidAt: orders.paidAt, free: sql<boolean>`not ${isSale}`, earned: num(earned),
      })
      .from(orders)
      .innerJoin(products, eq(orders.productId, products.id))
      .where(current)
      .orderBy(desc(orders.paidAt))
      .limit(5),
    db
      .select({ n: num(sql`count(*)`) })
      .from(downloads)
      .innerJoin(orders, eq(downloads.orderId, orders.id))
      .where(and(mine, gte(downloads.createdAt, p.from))),
    // Checkout only: a sale recorded by hand has the time it was typed in, not the time of the purchase
    db
      .select({
        weekday: num(sql`extract(isodow from ${orders.paidAt} at time zone 'Africa/Lagos')`),
        hour: num(sql`extract(hour from ${orders.paidAt} at time zone 'Africa/Lagos')`),
        orders: num(sql`count(*)`),
      })
      .from(orders)
      .where(and(current, eq(orders.source, "checkout")))
      .groupBy(sql`1`, sql`2`),
    db.select({ earned: num(sql`coalesce(sum(${earned}), 0)`) }).from(orders).where(and(counted, gt(orders.amount, 0))),
  ]);

  const series = (buckets: string[], isNow: boolean) => {
    const at = new Map(buckets.map((b, i) => [b, i]));
    const out = buckets.map((date) => ({ date, earned: 0, sales: 0 }));
    let free = 0;
    for (const r of daily) {
      if (r.isCurrent !== isNow) continue;
      const bucket = out[at.get(p.unit === "month" ? `${r.day.slice(0, 7)}-01` : r.day) ?? -1];
      if (!bucket) continue;
      bucket.earned += r.earned;
      bucket.sales += r.sales;
      free += r.free;
    }
    const who = people.find((r) => r.isCurrent === isNow);
    return {
      points: out,
      earned: out.reduce((t, b) => t + b.earned, 0),
      sales: out.reduce((t, b) => t + b.sales, 0),
      free,
      customers: who?.customers ?? 0,
      returning: who?.returning ?? 0,
    };
  };
  const weekdays = Array<number>(7).fill(0); // Monday first
  const hourly = Array<number>(24).fill(0);
  for (const h of hours) {
    weekdays[h.weekday - 1]! += h.orders;
    hourly[h.hour]! += h.orders;
  }
  return {
    range, source, unit: p.unit,
    current: series(p.buckets, true),
    previous: series(p.previousBuckets, false),
    products: byProduct,
    latest,
    downloads: fetched?.n ?? 0,
    weekdays, hours: hourly,
    everEarned: ever?.earned ?? 0,
  };
}
