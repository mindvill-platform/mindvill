// The ledger (Addendum A §6): the single record of what every sale earned and where its money is.
// Mindvill never holds creator money. The ledger says what the payment provider collected, what
// each creator earned, what has settled to their bank, and what was refunded.
//
// Every money event is one balanced transaction (entries sum to zero; debits +, credits −, kobo).
// The database enforces balance and append-only (drizzle/0008_ledger.sql). Each posting has an
// idempotency key, so a repeated webhook or a retry never posts twice.
//
// The payment provider code (checkout, once it exists) calls recordPayment, recordSettlement and
// recordRefund. Nothing here talks to a provider: switching providers doesn't touch the ledger.
import { and, asc, desc, eq, gte, inArray, isNotNull, lt, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import {
  ledgerEntries, ledgerTransactions, orders, products, stores,
  type LedgerTransaction, type Order,
} from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { feeBreakdown } from "../lib/fees.js";
import { feeTerms } from "./fees.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type LedgerAccount = (typeof ledgerEntries.$inferInsert)["account"];
type Kind = LedgerTransaction["kind"];
export type Line = { account: LedgerAccount; storeId?: string | null; amount: number };

const CREATOR_ACCOUNTS = new Set<LedgerAccount>(["creator_awaiting", "creator_settled", "creator_recoverable"]);

type Posting = {
  key: string;
  kind: Kind;
  memo: string;
  occurredAt: Date;
  storeId?: string | null;
  orderId?: string | null;
  reversesId?: string | null;
  reference?: string | null;
  createdBy?: string | null;
  lines: Line[];
};

/**
 * Posts one balanced transaction. Returns { posted: false } with the earlier transaction when the
 * key was already used, so callers can retry freely. Refuses unbalanced or malformed lines.
 */
export async function post(tx: Tx, p: Posting): Promise<{ posted: boolean; transaction: LedgerTransaction }> {
  const lines = p.lines.filter((l) => l.amount !== 0);
  for (const l of lines) {
    if (!Number.isSafeInteger(l.amount)) throw new Error(`Ledger amounts are whole kobo: ${l.amount}`);
    if (CREATOR_ACCOUNTS.has(l.account) !== Boolean(l.storeId)) throw new Error(`${l.account} ${l.storeId ? "takes no" : "needs a"} store`);
  }
  const total = lines.reduce((s, l) => s + l.amount, 0);
  if (lines.length < 2 || total !== 0) throw new Error(`Unbalanced ledger posting ${p.key}: ${lines.length} lines, total ${total}`);

  const [created] = await tx
    .insert(ledgerTransactions)
    .values({
      idempotencyKey: p.key,
      kind: p.kind,
      memo: p.memo,
      occurredAt: p.occurredAt,
      storeId: p.storeId ?? null,
      orderId: p.orderId ?? null,
      reversesId: p.reversesId ?? null,
      reference: p.reference ?? null,
      createdBy: p.createdBy ?? null,
    })
    .onConflictDoNothing({ target: ledgerTransactions.idempotencyKey })
    .returning();
  if (!created) {
    const [existing] = await tx.select().from(ledgerTransactions).where(eq(ledgerTransactions.idempotencyKey, p.key));
    return { posted: false, transaction: existing! };
  }
  await tx.insert(ledgerEntries).values(
    lines.map((l) => ({ transactionId: created.id, account: l.account, storeId: l.storeId ?? null, amount: l.amount })),
  );
  return { posted: true, transaction: created };
}

/** Posts the exact opposite of a transaction (a correction). A transaction is reversed at most once. */
export async function reverseTransaction(tx: Tx, transactionId: string, memo: string, createdBy: string | null) {
  const [original] = await tx.select().from(ledgerTransactions).where(eq(ledgerTransactions.id, transactionId));
  if (!original) throw new HttpError(404, "Ledger transaction not found", "not_found");
  if (original.kind === "reversal") throw new HttpError(409, "A reversal can't be reversed: post a new transaction", "is_reversal");
  const entries = await tx.select().from(ledgerEntries).where(eq(ledgerEntries.transactionId, transactionId));
  return post(tx, {
    key: `reversal:${transactionId}`,
    kind: "reversal",
    memo,
    occurredAt: new Date(),
    storeId: original.storeId,
    orderId: original.orderId,
    reversesId: original.id,
    createdBy,
    lines: entries.map((e) => ({ account: e.account, storeId: e.storeId, amount: -e.amount })),
  });
}

/** The processing fee a paid order's creator was charged: what's left of the gross after the platform fee and their net. */
const processingFeeOf = (o: { amount: number; platformFee: number | null; creatorNet: number | null }) =>
  o.platformFee === null || o.creatorNet === null ? 0 : o.amount - o.platformFee - o.creatorNet;

// ---------- Money events (called by the payment provider code) ----------

export type PaymentConfirmation = {
  orderId: string;
  provider: string; // monnify, paystack…
  reference: string; // the provider's collection reference
  gross: number; // kobo the customer paid
  providerFee: number; // kobo the provider kept
  paidAt: Date;
  expectedSettlementAt?: Date | null | undefined;
};

/**
 * A verified payment: works out the fees, marks the order paid and awaiting settlement, and posts
 * the sale. The amount paid must match what the order asked for. Safe to call twice.
 * The provider's fee comes out of the creator's share; provider_fee_expense is only the part
 * Mindvill covers (when it's bigger than the creator's share).
 *   Dr provider_clearing (gross − provider fee) · Dr provider_fee_expense · Dr fee_waiver_expense
 *   Cr creator_awaiting (net) · Cr platform_fee_revenue (fee before waiver)
 */
export async function recordPayment(p: PaymentConfirmation) {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, p.orderId)).for("update");
    if (!order) throw new HttpError(404, "Order not found", "not_found");
    const key = `sale:${order.id}`;
    if (order.settlementStatus) {
      const [existing] = await tx.select().from(ledgerTransactions).where(eq(ledgerTransactions.idempotencyKey, key));
      return { posted: false, order, transaction: existing ?? null };
    }
    if (order.source !== "checkout") throw new HttpError(409, "Only checkout orders have payments", "not_checkout");
    if (order.status !== "pending") throw new HttpError(409, `This order is ${order.status}`, "not_pending");
    if (order.listPrice === null) throw new HttpError(409, "The order has no list price", "no_list_price");
    if (!Number.isSafeInteger(p.gross) || !Number.isSafeInteger(p.providerFee) || p.providerFee < 0 || p.providerFee > p.gross) {
      throw new HttpError(400, "Invalid payment amounts", "invalid_amounts");
    }
    // The terms the customer was quoted, or today's for an order without a quote
    const [store] = await tx.select().from(stores).where(eq(stores.id, order.storeId));
    const terms = order.feeQuote ? null : await feeTerms(store!, tx, p.paidAt);
    const fees = feeBreakdown(
      order.listPrice, order.feeQuote?.config ?? terms!.config, order.feePayer ?? terms?.feePayer ?? "creator",
      order.feeQuote?.waived ?? terms?.waiver?.active ?? false, p.providerFee,
    );
    if (fees.gross !== p.gross) {
      throw new HttpError(409, `Paid ${p.gross} kobo but the order is for ${fees.gross}`, "amount_mismatch");
    }

    const [updated] = await tx
      .update(orders)
      .set({
        status: "paid",
        paidAt: p.paidAt,
        paymentReference: p.reference,
        amount: fees.gross,
        providerFee: p.providerFee,
        platformFee: fees.platformFee,
        feePayer: fees.feePayer,
        feeWaived: fees.feeWaived,
        creatorNet: fees.creatorNet,
        provider: p.provider,
        settlementStatus: "awaiting_settlement",
        expectedSettlementAt: p.expectedSettlementAt ?? null,
      })
      .where(eq(orders.id, order.id))
      .returning();
    const { transaction } = await post(tx, {
      key,
      kind: "sale",
      memo: `Sale ${order.id}`,
      occurredAt: p.paidAt,
      storeId: order.storeId,
      orderId: order.id,
      reference: p.reference,
      lines: [
        { account: "provider_clearing", amount: p.gross - p.providerFee },
        { account: "provider_fee_expense", amount: p.providerFee - fees.processingFee },
        { account: "fee_waiver_expense", amount: fees.waivedFee },
        { account: "creator_awaiting", storeId: order.storeId, amount: -fees.creatorNet },
        { account: "platform_fee_revenue", amount: -fees.fullFee },
      ],
    });
    return { posted: true, order: updated!, transaction };
  });
}

/** The provider settled a sale's creator share to the creator's bank. Waits while the sale or store is on hold. */
export async function recordSettlement(s: { orderId: string; reference: string; settledAt: Date }) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ order: orders, storeHeldAt: stores.heldAt })
      .from(orders)
      .innerJoin(stores, eq(orders.storeId, stores.id))
      .where(eq(orders.id, s.orderId))
      .for("update", { of: orders });
    if (!row) throw new HttpError(404, "Order not found", "not_found");
    const { order } = row;
    const key = `settlement:${order.id}`;
    if (order.settlementStatus === "settled") {
      const [existing] = await tx.select().from(ledgerTransactions).where(eq(ledgerTransactions.idempotencyKey, key));
      return { posted: false, order, transaction: existing ?? null };
    }
    if (order.settlementStatus !== "awaiting_settlement") throw new HttpError(409, "This sale isn't awaiting settlement", "not_awaiting");
    if (order.heldAt || row.storeHeldAt) throw new HttpError(409, "This sale is on hold, so it can't settle", "on_hold");

    const [updated] = await tx
      .update(orders)
      .set({ settlementStatus: "settled", settledAt: s.settledAt, settlementReference: s.reference })
      .where(eq(orders.id, order.id))
      .returning();
    // Fees took the whole price: nothing reached the bank, so there's nothing to post
    if (order.creatorNet === 0) return { posted: false, order: updated!, transaction: null };
    const { transaction } = await post(tx, {
      key,
      kind: "settlement",
      memo: `Settled to bank ${order.id}`,
      occurredAt: s.settledAt,
      storeId: order.storeId,
      orderId: order.id,
      reference: s.reference,
      lines: [
        { account: "creator_awaiting", storeId: order.storeId, amount: order.creatorNet! },
        { account: "creator_settled", storeId: order.storeId, amount: -order.creatorNet! },
      ],
    });
    return { posted: true, order: updated!, transaction };
  });
}

/**
 * A full refund or a lost chargeback: the customer gets the gross back and loses access. Before
 * settlement the creator's earning is cancelled; after settlement the money is already in their
 * bank, so it's recorded as owed back (creator_recoverable, Addendum A §10). The platform fee is
 * returned. The provider usually keeps its fee: the creator isn't charged for it on a refunded
 * sale, so it becomes a platform cost.
 */
export async function recordRefund(r: { orderId: string; reference: string; refundedAt: Date; kind: "refund" | "chargeback"; reason: string; createdBy?: string | null }) {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, r.orderId)).for("update");
    if (!order) throw new HttpError(404, "Order not found", "not_found");
    const key = `refund:${order.id}`;
    if (order.settlementStatus === "refunded") {
      const [existing] = await tx.select().from(ledgerTransactions).where(eq(ledgerTransactions.idempotencyKey, key));
      return { posted: false, order, transaction: existing ?? null };
    }
    if (order.settlementStatus !== "awaiting_settlement" && order.settlementStatus !== "settled" && order.settlementStatus !== "disputed") {
      throw new HttpError(409, "Only sales paid through checkout can be refunded", "not_refundable");
    }
    const settled = order.settledAt !== null;
    // The fee lines are the sale's, turned around
    const [sale] = await tx.select().from(ledgerTransactions).where(eq(ledgerTransactions.idempotencyKey, `sale:${order.id}`));
    if (!sale) throw new Error(`Order ${order.id} has no sale in the ledger`);
    const saleLines = await tx.select().from(ledgerEntries).where(eq(ledgerEntries.transactionId, sale.id));
    const line = (account: LedgerAccount) => saleLines.filter((l) => l.account === account).reduce((t, l) => t + l.amount, 0);

    const [updated] = await tx
      .update(orders)
      .set({ status: "refunded", settlementStatus: "refunded", refundedAt: r.refundedAt })
      .where(eq(orders.id, order.id))
      .returning();
    const { transaction } = await post(tx, {
      key,
      kind: r.kind,
      memo: `${r.kind === "refund" ? "Refund" : "Chargeback"}: ${r.reason}`,
      occurredAt: r.refundedAt,
      storeId: order.storeId,
      orderId: order.id,
      reference: r.reference,
      createdBy: r.createdBy ?? null,
      lines: [
        { account: settled ? "creator_recoverable" : "creator_awaiting", storeId: order.storeId, amount: -line("creator_awaiting") },
        { account: "platform_fee_revenue", amount: -line("platform_fee_revenue") },
        { account: "fee_waiver_expense", amount: -line("fee_waiver_expense") },
        { account: "provider_fee_expense", amount: processingFeeOf(order) },
        { account: "refunds_chargebacks", amount: -order.amount },
      ],
    });
    return { posted: true, order: updated!, transaction };
  });
}


// ---------- Reading the ledger ----------

/** A store's totals (kobo). Everything comes from ledger entries, not from orders. */
export async function storeTotals(storeId: string) {
  const rows = await db
    .select({
      account: ledgerEntries.account,
      kind: ledgerTransactions.kind,
      total: sql<number>`sum(${ledgerEntries.amount})`.mapWith(Number),
    })
    .from(ledgerEntries)
    .innerJoin(ledgerTransactions, eq(ledgerEntries.transactionId, ledgerTransactions.id))
    .where(eq(ledgerEntries.storeId, storeId))
    .groupBy(ledgerEntries.account, ledgerTransactions.kind);
  const sum = (f: (r: (typeof rows)[number]) => boolean) => rows.filter(f).reduce((t, r) => t + r.total, 0);
  return {
    // What sales earned the creator, before refunds
    earned: -sum((r) => r.kind === "sale" && r.account === "creator_awaiting"),
    awaitingSettlement: -sum((r) => r.account === "creator_awaiting"),
    settled: -sum((r) => r.account === "creator_settled"),
    refunded: sum((r) => (r.kind === "refund" || r.kind === "chargeback") && r.account !== "creator_settled"),
    // Refunded after the money had settled to the creator's bank: owed back (Addendum A §10)
    owedBack: sum((r) => r.account === "creator_recoverable"),
  };
}

/** The store's checkout sales with their money breakdown, newest first. */
export async function storeSales(storeId: string, limit = 200) {
  const rows = await db
    .select({ order: orders, productTitle: products.title, storeHeldAt: stores.heldAt })
    .from(orders)
    .innerJoin(products, eq(orders.productId, products.id))
    .innerJoin(stores, eq(orders.storeId, stores.id))
    .where(and(eq(orders.storeId, storeId), isNotNull(orders.settlementStatus)))
    .orderBy(desc(orders.paidAt))
    .limit(limit);
  return rows.map(({ order: o, productTitle, storeHeldAt }) => ({
    id: o.id,
    productTitle,
    buyerEmail: o.buyerEmail,
    paidAt: o.paidAt,
    listPrice: o.listPrice,
    gross: o.amount,
    platformFee: o.platformFee,
    processingFee: processingFeeOf(o),
    feePayer: o.feePayer,
    feeWaived: o.feeWaived,
    creatorNet: o.creatorNet,
    provider: o.provider,
    reference: o.paymentReference,
    // On hold is shown over awaiting: the sale won't settle until it's released
    status: o.settlementStatus === "awaiting_settlement" && (o.heldAt || storeHeldAt) ? ("on_hold" as const) : o.settlementStatus!,
    holdReason: o.holdReason ?? null,
    expectedSettlementAt: o.expectedSettlementAt,
    settledAt: o.settledAt,
    settlementReference: o.settlementReference,
    refundedAt: o.refundedAt,
  }));
}

const lagosDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" });
const lagosTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", minute: "2-digit", hour12: false });
const naira = (kobo: number) => (kobo / 100).toFixed(2);
// Text from creators and buyers: quoted when needed, and a leading = + - @ is neutralised so a
// spreadsheet doesn't run it as a formula. Numbers are written as they are.
const csvText = (v: string) => {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r']/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const KIND_LABEL: Record<Kind, string> = {
  sale: "Sale", settlement: "Settled to bank", refund: "Refund", chargeback: "Chargeback", reversal: "Correction", adjustment: "Adjustment",
};

/**
 * A settlement statement (Addendum A §6): every ledger movement on the store's accounts between
 * from (inclusive) and to (exclusive), in Lagos time, as CSV. Amounts in naira; the columns show
 * how each line changed what's awaiting settlement, what has settled, and what's owed back.
 */
export async function storeStatement(storeId: string, from: Date, to: Date) {
  const rows = await db
    .select({
      tx: ledgerTransactions,
      account: ledgerEntries.account,
      amount: ledgerEntries.amount,
      productTitle: products.title,
      buyerEmail: orders.buyerEmail,
      gross: orders.amount,
      platformFee: orders.platformFee,
      creatorNet: orders.creatorNet,
    })
    .from(ledgerEntries)
    .innerJoin(ledgerTransactions, eq(ledgerEntries.transactionId, ledgerTransactions.id))
    .leftJoin(orders, eq(ledgerTransactions.orderId, orders.id))
    .leftJoin(products, eq(orders.productId, products.id))
    .where(and(eq(ledgerEntries.storeId, storeId), gte(ledgerTransactions.occurredAt, from), lt(ledgerTransactions.occurredAt, to)))
    .orderBy(asc(ledgerTransactions.occurredAt), asc(ledgerTransactions.createdAt));

  // One CSV line per transaction, with the change on each of the creator's accounts
  const byTx = new Map<string, { r: (typeof rows)[number]; awaiting: number; settled: number; owed: number }>();
  for (const r of rows) {
    const line = byTx.get(r.tx.id) ?? { r, awaiting: 0, settled: 0, owed: 0 };
    if (r.account === "creator_awaiting") line.awaiting -= r.amount;
    if (r.account === "creator_settled") line.settled -= r.amount;
    if (r.account === "creator_recoverable") line.owed += r.amount;
    byTx.set(r.tx.id, line);
  }
  const header = ["Date", "Time", "Type", "Product", "Customer", "Reference", "Customer paid (NGN)", "Platform fee (NGN)", "Processing fee (NGN)", "Awaiting settlement change (NGN)", "Settled to bank change (NGN)", "Owed back change (NGN)", "Sale ID"];
  const lines = [...byTx.values()].map(({ r, awaiting, settled, owed }) => {
    const isSale = r.tx.kind === "sale";
    return [
      lagosDate.format(r.tx.occurredAt), lagosTime.format(r.tx.occurredAt), KIND_LABEL[r.tx.kind],
      csvText(r.productTitle ?? ""), csvText(r.buyerEmail ?? ""), csvText(r.tx.reference ?? ""),
      isSale && r.gross !== null ? naira(r.gross) : "", isSale && r.platformFee !== null ? naira(r.platformFee) : "",
      isSale && r.gross !== null ? naira(processingFeeOf({ amount: r.gross, platformFee: r.platformFee, creatorNet: r.creatorNet })) : "",
      naira(awaiting), naira(settled), naira(owed), r.tx.orderId ?? "",
    ].join(",");
  });
  return { csv: `\uFEFF${[header.join(","), ...lines].join("\r\n")}\r\n`, rows: lines.length };
}

// ---------- Admin ----------

/** Every account's balance, platform-wide. The total is always zero: the database refuses anything else. */
export async function trialBalance() {
  const rows = await db
    .select({ account: ledgerEntries.account, total: sql<number>`sum(${ledgerEntries.amount})`.mapWith(Number), entries: sql<number>`count(*)`.mapWith(Number) })
    .from(ledgerEntries)
    .groupBy(ledgerEntries.account);
  const [counts] = await db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(ledgerTransactions);
  const ACCOUNTS: LedgerAccount[] = [
    "provider_clearing", "creator_awaiting", "creator_settled", "creator_recoverable", "platform_fee_revenue",
    "provider_fee_expense", "fee_waiver_expense", "refunds_chargebacks", "referral_payable",
  ];
  const by = new Map(rows.map((r) => [r.account, r]));
  const accounts = ACCOUNTS.map((a) => ({ account: a, balance: by.get(a)?.total ?? 0, entries: by.get(a)?.entries ?? 0 }));
  return { accounts, total: accounts.reduce((t, a) => t + a.balance, 0), transactions: counts?.n ?? 0 };
}

/** Recent ledger transactions with their entries, optionally for one store. */
export async function journal(filter: { storeId?: string | undefined; before?: Date | undefined; limit: number }) {
  const where = and(
    filter.storeId ? eq(ledgerTransactions.storeId, filter.storeId) : undefined,
    filter.before ? lt(ledgerTransactions.createdAt, filter.before) : undefined,
  );
  const txs = await db
    .select({ tx: ledgerTransactions, storeName: stores.name, storeSlug: stores.slug })
    .from(ledgerTransactions)
    .leftJoin(stores, eq(ledgerTransactions.storeId, stores.id))
    .where(where)
    .orderBy(desc(ledgerTransactions.createdAt))
    .limit(filter.limit);
  const ids = txs.map((t) => t.tx.id);
  const entries = ids.length
    ? await db.select().from(ledgerEntries).where(inArray(ledgerEntries.transactionId, ids)).orderBy(desc(ledgerEntries.amount))
    : [];
  return txs.map(({ tx, storeName, storeSlug }) => ({
    ...tx,
    storeName,
    storeSlug,
    entries: entries.filter((e) => e.transactionId === tx.id).map((e) => ({ account: e.account, storeId: e.storeId, amount: e.amount })),
  }));
}
