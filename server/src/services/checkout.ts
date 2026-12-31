// Buying a product. The order is created first with its fee terms fixed, then Paystack takes the
// payment. Nothing the browser or a webhook says marks an order paid: both only make us ask
// Paystack (confirmPayment), and the ledger records it once however often that happens.
import { randomBytes } from "node:crypto";
import { and, count, eq, gt, isNull } from "drizzle-orm";
import { db } from "../db/index.js";
import { legalAcceptances, orders, products, stores, type Product, type Store } from "../db/schema.js";
import { env } from "../env.js";
import { alertTeam } from "../lib/alerts.js";
import { HttpError } from "../lib/errors.js";
import { feeBreakdown } from "../lib/fees.js";
import { CHECKOUT_DOCUMENTS, LEGAL_VERSIONS } from "../lib/legal.js";
import { takeTurns } from "../lib/limit.js";
import { paystackProvider, paystackReady, refundedAmount, startPayment, verifyPayment } from "../lib/paystack.js";
import { contentsOf, isDeliverable } from "./contents.js";
import { feeTerms } from "./fees.js";
import { recordPayment, recordRefund } from "./ledger.js";
import { newAccessToken, sendDeliveryEmail } from "./orders.js";
import { payoutAccount } from "./payouts.js";
import { confirmProPayment, syncProRefund } from "./pro.js";
import { assertNotBanned, syncOrder } from "./membership.js";
import { teachingFor } from "./teaching.js";

const MAX_CHECKOUTS_PER_HOUR = 30;
const MAX_FREE_PER_EMAIL_PER_DAY = 10;

async function priceNow(store: Store, listPrice: number) {
  const terms = await feeTerms(store);
  const waived = terms.waiver?.active ?? false;
  const fees = feeBreakdown(listPrice, terms.config, terms.feePayer, waived, terms.processing);
  return { fees, quote: { config: terms.config, waived } };
}

/** What the product page needs: whether it can be bought, and the total when the customer pays the fee. */
export async function checkoutInfo(storeId: string, { kind, price: listPrice }: Pick<Product, "kind" | "price">) {
  const [store] = await db.select().from(stores).where(eq(stores.id, storeId));
  if (kind === "course" && !(await teachingFor(store!.ownerId)).allowed) return { open: false, courseClosed: true, total: listPrice, fee: 0 };
  if (listPrice === 0) return { open: true, total: 0, fee: 0 };
  const [{ fees }, account] = await Promise.all([priceNow(store!, listPrice), paystackReady ? payoutAccount(storeId) : null]);
  return { open: account !== null, total: fees.gross, fee: fees.gross - listPrice };
}

async function buyable(productId: string): Promise<{ product: Product; store: Store }> {
  const [row] = await db
    .select({ product: products, store: stores })
    .from(products)
    .innerJoin(stores, eq(products.storeId, stores.id))
    .where(and(eq(products.id, productId), eq(products.status, "published"), isNull(products.blockedAt), isNull(stores.heldAt)));
  if (!row) throw new HttpError(404, "This product is no longer on sale", "not_found");
  if (row.product.kind === "course" && row.product.courseAccess !== "purchase") throw new HttpError(409, "This course isn't sold on its own. Reload the page to see how to get in.", "not_for_sale");
  if (row.product.kind === "course" && !(await teachingFor(row.store.ownerId)).allowed) {
    throw new HttpError(409, "This course isn't taking new students right now. Please check back later.", "course_closed");
  }
  if (!isDeliverable(row.product, await contentsOf(productId))) throw new HttpError(409, "The seller is updating this product. Please try again later.", "no_files");
  return row;
}

type CheckoutInput = {
  productId: string; email: string; name: string | null;
  total: number; // kobo the customer was shown
  userId: string | null; ipHash: string | null; userAgent: string | null;
};

/** Starts a purchase. Paid: where to send the customer to pay. Free: their download token. */
export async function startCheckout(input: CheckoutInput): Promise<{ payUrl: string } | { token: string }> {
  const { product, store } = await buyable(input.productId);
  await assertNotBanned(product.id, input.email);

  const free = product.price === 0;
  const { fees, quote } = await priceNow(store, product.price);
  if (fees.gross !== input.total) throw new HttpError(409, "The price has just changed. Reload the page to see the new one.", "price_changed");
  const account = free ? null : paystackReady ? await payoutAccount(store.id) : null;
  if (!free && !account) throw new HttpError(409, "This store can't take payments yet. Please check back soon.", "payments_closed");

  const reference = free ? null : `mv-${randomBytes(16).toString("hex")}`;
  const order = await db.transaction(async (tx) => {
    if (input.ipHash) {
      await takeTurns(tx, `checkout-ip:${input.ipHash}`);
      const [recent] = await tx
        .select({ n: count() })
        .from(legalAcceptances)
        .where(and(
          eq(legalAcceptances.ipHash, input.ipHash), eq(legalAcceptances.context, "checkout"), eq(legalAcceptances.document, "terms"),
          gt(legalAcceptances.acceptedAt, new Date(Date.now() - 3_600_000)),
        ));
      if ((recent?.n ?? 0) >= MAX_CHECKOUTS_PER_HOUR) throw new HttpError(429, "Too many tries. Please wait a while and try again.", "too_many_checkouts");
    }
    if (free) {
      await takeTurns(tx, `checkout-free:${input.email}`);
      // Each free order emails whoever's address was typed, so one address can't be flooded
      const [sent] = await tx
        .select({ n: count() })
        .from(orders)
        .where(and(eq(orders.buyerEmail, input.email), eq(orders.source, "checkout"), eq(orders.amount, 0), gt(orders.createdAt, new Date(Date.now() - 86_400_000))));
      if ((sent?.n ?? 0) >= MAX_FREE_PER_EMAIL_PER_DAY) throw new HttpError(429, "That email has had a lot of free downloads today. Please try again tomorrow.", "too_many_free");
    }
    const [created] = await tx
      .insert(orders)
      .values({
        storeId: store.id, productId: product.id, buyerEmail: input.email, buyerName: input.name,
        amount: fees.gross, currency: product.currency, source: "checkout", accessToken: newAccessToken(),
        ...(free
          ? { status: "paid" as const, paidAt: new Date() }
          : { status: "pending" as const, paymentReference: reference, provider: paystackProvider, listPrice: product.price, feePayer: fees.feePayer, feeQuote: quote }),
      })
      .returning();
    await tx.insert(legalAcceptances).values(
      CHECKOUT_DOCUMENTS.map((document) => ({
        userId: input.userId, email: input.email, document, version: LEGAL_VERSIONS[document],
        context: "checkout" as const, ipHash: input.ipHash, userAgent: input.userAgent,
      })),
    );
    return created!;
  });

  if (free) {
    await letIn(order.id);
    await sendDeliveryEmail(order.id);
    return { token: order.accessToken };
  }
  const payUrl = await startPayment({
    email: input.email, amount: fees.gross, reference: reference!, callbackUrl: `${env.siteUrl}/checkout/complete`,
    split: { subaccount: account!.subaccountCode, platformFee: fees.platformFee },
  });
  return { payUrl };
}

/** Opens the community that comes with a product. If it fails, the buyer still gets in when they open it: membership.ts looks for purchases it missed. */
async function letIn(orderId: string) {
  await syncOrder(orderId).catch((error) => console.error(`[community] Order ${orderId} wasn't matched to its community yet:`, error));
}

/** Paystack pays out the next working day. Public holidays aren't counted, so it's shown as "expected". */
export function nextWorkingDay(from: Date): Date {
  const d = new Date(from.getTime() + 86_400_000);
  // Lagos is UTC+1 all year
  const weekday = () => new Date(d.getTime() + 3_600_000).getUTCDay();
  while (weekday() === 0 || weekday() === 6) d.setTime(d.getTime() + 86_400_000);
  return d;
}

export type PaymentState =
  | { state: "paid"; token: string }
  | { state: "pending" | "failed"; productPath: string }
  | { state: "refunded" | "unknown" };

/** Asks Paystack about a payment and, if it went through, records it and delivers. Safe to repeat. */
export async function confirmPayment(reference: string): Promise<PaymentState> {
  const [row] = await db
    .select({ order: orders, productSlug: products.slug, storeSlug: stores.slug })
    .from(orders)
    .innerJoin(products, eq(orders.productId, products.id))
    .innerJoin(stores, eq(orders.storeId, stores.id))
    .where(eq(orders.paymentReference, reference));
  if (!row || row.order.source !== "checkout") return { state: "unknown" };
  const { order } = row;
  const productPath = `/creator/${row.storeSlug}/${row.productSlug}`;
  if (order.status === "paid") return { state: "paid", token: order.accessToken };
  if (order.status !== "pending") return { state: "refunded" };

  const tx = await verifyPayment(reference);
  if (!tx) return { state: "pending", productPath };
  if (tx.status === "failed" || tx.status === "abandoned") return { state: "failed", productPath };
  if (tx.status !== "success") return { state: "pending", productPath };
  if (tx.reference !== reference || tx.currency !== order.currency || tx.fees === null) {
    throw new HttpError(409, `Payment ${reference} doesn't match its order (${tx.currency}, fees ${tx.fees})`, "payment_mismatch");
  }

  const paidAt = tx.paid_at ? new Date(tx.paid_at) : new Date();
  const result = await recordPayment({
    orderId: order.id, provider: order.provider ?? paystackProvider, reference, gross: tx.amount, providerFee: tx.fees, paidAt,
    expectedSettlementAt: nextWorkingDay(paidAt),
  });
  if (result.posted) {
    const { platformFee, creatorNet } = result.order;
    const split = tx.fees_split;
    if (split && ((split.integration ?? platformFee) !== platformFee || (split.subaccount ?? creatorNet) !== creatorNet)) {
      // The customer paid and gets the product, but the money wasn't shared as the ledger says
      await alertTeam(`Split mismatch on ${reference}`, `Order ${order.id}. Ledger: Mindvill ${platformFee}, creator ${creatorNet} kobo. Paystack: ${JSON.stringify(split)}.`);
    }
    await letIn(order.id);
    await sendDeliveryEmail(order.id);
  }
  return { state: "paid", token: order.accessToken };
}

/** A refund made in Paystack's dashboard: once the whole payment has gone back, close the sale. */
async function syncRefund(reference: string) {
  const [order] = await db.select().from(orders).where(eq(orders.paymentReference, reference));
  if (!order) return;
  if (order.status === "refunded") return syncOrder(order.id); // in case the first try stopped halfway
  const tx = await verifyPayment(reference);
  if (!tx) return;
  if (order.status === "pending") await confirmPayment(reference); // the sale's own webhook never arrived
  const full = tx.status === "reversed" || (await refundedAmount(tx.id)) >= order.amount;
  if (!full) {
    await alertTeam(`Partial refund on ${reference}`, `Order ${order.id}. Only full refunds are recorded automatically, so the ledger still shows the whole sale.`);
    return;
  }
  await recordRefund({ orderId: order.id, reference, refundedAt: new Date(), kind: "refund", reason: "Refunded in Paystack" });
  await syncOrder(order.id);
}

type WebhookEvent = { event?: unknown; data?: Record<string, unknown> | null };

/** Acts on a webhook whose signature has been checked. It only tells us which payment to look at. */
export async function handleWebhook(body: WebhookEvent) {
  const event = typeof body?.event === "string" ? body.event : "";
  const data = body?.data ?? {};
  const nested = (data.transaction ?? {}) as { reference?: unknown };
  const reference = [data.transaction_reference, nested.reference, data.reference].find((r): r is string => typeof r === "string");
  // mv-: a product sale. pro-: a creator paying for Pro.
  const pro = reference?.startsWith("pro-");
  if (!reference || !(pro || reference.startsWith("mv-"))) return;
  try {
    if (event === "charge.success") await (pro ? confirmProPayment(reference) : confirmPayment(reference));
    else if (event === "refund.processed") await (pro ? syncProRefund(reference) : syncRefund(reference));
    else if (event === "charge.dispute.create") await alertTeam(`Dispute opened on ${reference}`, "A customer disputed this payment. Answer it in the Paystack dashboard before its deadline.");
  } catch (error) {
    // Our own refusals (a wrong amount, say) won't get better by retrying: alert and accept.
    // Anything else fails the webhook, so Paystack sends it again.
    if (!(error instanceof HttpError) || error.status >= 500) throw error;
    await alertTeam(`Couldn't process ${event} for ${reference}`, error.message);
  }
}
