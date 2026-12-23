// A store's fee terms: the admin fee settings, who pays, and any launch waiver (Addendum A §3).
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { orders, type Store } from "../db/schema.js";
import { feeBreakdown, type FeeConfig, type FeePayer } from "../lib/fees.js";
import { getSetting } from "./settings.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function feeConfig(q: Tx | typeof db = db): Promise<FeeConfig> {
  return {
    percent: await getSetting("fees.ngn.percent", q),
    flat: await getSetting("fees.ngn.flat", q),
    cap: await getSetting("fees.ngn.cap", q),
  };
}

/** The provider's usual rates, to estimate a sale before it happens. The ledger uses the real fee. */
export async function processingConfig(q: Tx | typeof db = db): Promise<FeeConfig> {
  return {
    percent: await getSetting("processing.ngn.percent", q),
    flat: await getSetting("processing.ngn.flat", q),
    cap: await getSetting("processing.ngn.cap", q),
    flatFrom: await getSetting("processing.ngn.flatFrom", q),
  };
}

/** List-price sales that went through a payment provider: counts toward a waiver's limit. */
async function providerSalesTotal(storeId: string, q: Tx | typeof db = db) {
  const [row] = await q
    .select({ total: sql<number>`coalesce(sum(${orders.listPrice}), 0)`.mapWith(Number) })
    .from(orders)
    .where(and(eq(orders.storeId, storeId), isNotNull(orders.settlementStatus), sql`${orders.settlementStatus} <> 'refunded'`));
  return row?.total ?? 0;
}

export type FeeTerms = {
  config: FeeConfig;
  processing: FeeConfig;
  feePayer: FeePayer;
  feePayerIsDefault: boolean;
  waiver: null | { active: boolean; until: Date | null; limit: number | null; used: number };
};

export async function feeTerms(store: Store, q: Tx | typeof db = db, now = new Date()): Promise<FeeTerms> {
  const config = await feeConfig(q);
  const processing = await processingConfig(q);
  const defaultPayer = (await getSetting("fees.payer", q)) as FeePayer;
  let waiver: FeeTerms["waiver"] = null;
  if (store.feeWaiverUntil || store.feeWaiverLimit !== null) {
    const used = await providerSalesTotal(store.id, q);
    const timeOk = !store.feeWaiverUntil || store.feeWaiverUntil > now;
    const amountOk = store.feeWaiverLimit === null || used < store.feeWaiverLimit;
    waiver = { active: timeOk && amountOk, until: store.feeWaiverUntil, limit: store.feeWaiverLimit, used };
  }
  return { config, processing, feePayer: store.feePayer ?? defaultPayer, feePayerIsDefault: store.feePayer === null, waiver };
}

export async function quoteFor(store: Store, listPrice: number, q: Tx | typeof db = db) {
  const terms = await feeTerms(store, q);
  return feeBreakdown(listPrice, terms.config, terms.feePayer, terms.waiver?.active ?? false, terms.processing);
}
