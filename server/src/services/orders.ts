import { randomBytes } from "node:crypto";
import { and, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { downloads, orders, productFiles, products, profiles, stores, type Order } from "../db/schema.js";
import { env } from "../env.js";
import { HttpError } from "../lib/errors.js";
import { escapeHtml, formatNaira, sendEmail, type Email } from "../lib/email.js";

/** 32 random bytes: the secret in <site>/download/<token>. */
export function newAccessToken() {
  return randomBytes(32).toString("base64url");
}

export const downloadUrl = (token: string) => `${env.siteUrl}/download/${token}`;

async function requireStore(ownerId: string) {
  const [store] = await db.select().from(stores).where(eq(stores.ownerId, ownerId));
  if (!store) throw new HttpError(409, "Create your store first", "no_store");
  return store;
}

async function ownedOrder(ownerId: string, orderId: string) {
  const [row] = await db
    .select({ order: orders })
    .from(orders)
    .innerJoin(stores, eq(orders.storeId, stores.id))
    .where(and(eq(orders.id, orderId), eq(stores.ownerId, ownerId)));
  if (!row) throw new HttpError(404, "Order not found", "not_found");
  return row.order;
}

/** What the seller sees for an order. */
function sellerView(order: Order, productTitle: string, downloadCount: number) {
  return {
    id: order.id,
    productId: order.productId,
    productTitle,
    buyerEmail: order.buyerEmail,
    buyerName: order.buyerName,
    amount: order.amount,
    currency: order.currency,
    status: order.status,
    source: order.source,
    note: order.note,
    paidAt: order.paidAt,
    createdAt: order.createdAt,
    downloadCount,
    downloadUrl: order.status === "paid" ? downloadUrl(order.accessToken) : null,
    heldAt: order.heldAt,
    holdReason: order.holdReason,
    imported: order.importId !== null,
  };
}

// ---------- Delivery email ----------

/** Sends the buyer their download link. Returns whether the email went out. */
export async function sendDeliveryEmail(orderId: string) {
  const [row] = await db
    .select({ order: orders, product: products, store: stores, sellerEmail: profiles.email })
    .from(orders)
    .innerJoin(products, eq(orders.productId, products.id))
    .innerJoin(stores, eq(orders.storeId, stores.id))
    .innerJoin(profiles, eq(stores.ownerId, profiles.id))
    .where(eq(orders.id, orderId));
  if (!row || row.order.status !== "paid") return false;
  return sendEmail(deliveryEmail(row));
}

/**
 * The "your download is ready" email. With `moved`, it says the store has moved to the
 * platform, for customers brought over by a CSV import.
 */
export function deliveryEmail(row: { order: Order; product: { title: string }; store: { name: string }; sellerEmail: string }, moved = false): Email {
  const { order, product, store } = row;

  const link = downloadUrl(order.accessToken);
  const hello = order.buyerName ? `Hi ${order.buyerName.split(" ")[0]},` : "Hi,";
  const paid = moved
    ? `${store.name} has moved their store to ${env.brandName}, and your earlier purchase came with them. No need to pay again.`
    : order.amount > 0
      ? `You paid ${formatNaira(order.amount)}.`
      : "";
  const text = [
    hello,
    "",
    `Your copy of "${product.title}" from ${store.name} is ready. ${paid}`.trim(),
    "",
    `Download it here: ${link}`,
    "",
    "Keep this email: the link is yours, and works on any phone or laptop.",
    `Sign up or log in at ${env.siteUrl}/library with ${order.buyerEmail} to see all your purchases in one place.`,
    "",
    `Questions about the product? Reply to this email to reach ${store.name}.`,
    `Problem with your download? Email ${env.supportEmail}.`,
    "",
    `Sold through ${env.brandName}.`,
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#eef4fb;font-family:Arial,Helvetica,sans-serif;color:#0c2444">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
  <p style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#4a6585;margin:0 0 8px">${escapeHtml(store.name)}</p>
  <h1 style="font-size:24px;line-height:1.25;margin:0 0 16px">Your download is ready</h1>
  <p style="font-size:16px;line-height:1.5;margin:0 0 8px">${escapeHtml(hello)}</p>
  <p style="font-size:16px;line-height:1.5;margin:0 0 24px">Your copy of <strong>${escapeHtml(product.title)}</strong> is ready. ${escapeHtml(paid)}</p>
  <a href="${link}" style="display:inline-block;background:#315cff;color:#fff;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:999px">Download now</a>
  <p style="font-size:14px;line-height:1.5;color:#4a6585;margin:24px 0 0">Keep this email: the link is yours and works on any phone or laptop.
  Log in at <a href="${env.siteUrl}/library" style="color:#315cff">${escapeHtml(env.siteUrl.replace(/^https?:\/\//, ""))}/library</a> with ${escapeHtml(order.buyerEmail)} to see all your purchases.</p>
  <p style="font-size:14px;line-height:1.5;color:#4a6585;margin:16px 0 0">Questions about the product? Reply to this email to reach ${escapeHtml(store.name)}.
  Problem with your download? Email <a href="mailto:${escapeHtml(env.supportEmail)}" style="color:#315cff">${escapeHtml(env.supportEmail)}</a>.</p>
  <p style="font-size:12px;color:#4a6585;margin:24px 0 0">Sold through ${escapeHtml(env.brandName)}</p>
</div></body></html>`;

  return {
    to: order.buyerEmail,
    subject: moved ? `${product.title}: your copy is now on ${env.brandName}` : `Your download: ${product.title}`,
    text,
    html,
    replyTo: row.sellerEmail,
  };
}

/**
 * Marks an order paid and emails the buyer. Safe to call twice: only the first call does anything.
 * Checkout's payment webhook will call this.
 */
export async function fulfilOrder(orderId: string, paymentReference?: string) {
  const [updated] = await db
    .update(orders)
    .set({ status: "paid", paidAt: new Date(), ...(paymentReference ? { paymentReference } : {}) })
    .where(and(eq(orders.id, orderId), eq(orders.status, "pending")))
    .returning();
  if (!updated) return { fulfilled: false, emailSent: false };
  return { fulfilled: true, emailSent: await sendDeliveryEmail(orderId) };
}

// ---------- Seller: manual orders ----------

type ManualOrderInput = {
  productId: string;
  buyerEmail: string;
  buyerName: string | null;
  amount: number;
  note: string | null;
  sendEmail: boolean;
};

/** The seller gives a buyer access: paid by bank transfer, a gift, a reviewer copy… */
export async function createManualOrder(ownerId: string, input: ManualOrderInput) {
  const store = await requireStore(ownerId);
  if (store.heldAt) throw new HttpError(403, "Your store is on hold, so new sales are paused. See the reason on your dashboard.", "store_held");
  const [product] = await db
    .select()
    .from(products)
    .where(and(eq(products.id, input.productId), eq(products.storeId, store.id)));
  if (!product) throw new HttpError(404, "Product not found", "not_found");
  if (product.blockedAt) throw new HttpError(403, "This product was taken down, so it can't be sold. See the reason on the product.", "product_blocked");
  if (product.status === "archived") throw new HttpError(409, "This product is archived", "product_archived");
  const [files] = await db
    .select({ n: count() })
    .from(productFiles)
    .where(and(eq(productFiles.productId, product.id), eq(productFiles.isActive, true)));
  if (!files?.n) throw new HttpError(409, "Upload a file to this product first, so there's something to download", "no_files");

  const [order] = await db
    .insert(orders)
    .values({
      storeId: store.id,
      productId: product.id,
      buyerEmail: input.buyerEmail,
      buyerName: input.buyerName,
      amount: input.amount,
      currency: product.currency,
      status: "paid",
      source: "manual",
      accessToken: newAccessToken(),
      note: input.note,
      paidAt: new Date(),
    })
    .returning();

  const emailSent = input.sendEmail ? await sendDeliveryEmail(order!.id) : false;
  return { order: sellerView(order!, product.title, 0), emailSent };
}

export async function listStoreOrders(ownerId: string) {
  const store = await requireStore(ownerId);
  const rows = await db
    .select({ order: orders, productTitle: products.title })
    .from(orders)
    .innerJoin(products, eq(orders.productId, products.id))
    .where(eq(orders.storeId, store.id))
    .orderBy(desc(orders.createdAt))
    .limit(200);

  const ids = rows.map((r) => r.order.id);
  const counts = ids.length
    ? await db
        .select({ orderId: downloads.orderId, n: count() })
        .from(downloads)
        .where(inArray(downloads.orderId, ids))
        .groupBy(downloads.orderId)
    : [];
  const byOrder = new Map(counts.map((c) => [c.orderId, c.n]));

  const [totals] = await db
    .select({
      paidCount: sql<number>`count(*) filter (where ${orders.status} = 'paid')`.mapWith(Number),
      paidAmount: sql<number>`coalesce(sum(${orders.amount}) filter (where ${orders.status} = 'paid'), 0)`.mapWith(Number),
    })
    .from(orders)
    .where(eq(orders.storeId, store.id));

  return {
    orders: rows.map((r) => sellerView(r.order, r.productTitle, byOrder.get(r.order.id) ?? 0)),
    totals: totals ?? { paidCount: 0, paidAmount: 0 },
  };
}

export async function resendDeliveryEmail(ownerId: string, orderId: string) {
  const order = await ownedOrder(ownerId, orderId);
  if (order.status !== "paid") throw new HttpError(409, "This buyer no longer has access", "no_access");
  return { emailSent: await sendDeliveryEmail(order.id) };
}

/** Removes a manual order's access (e.g. a transfer that bounced). Checkout orders get refunds instead. */
export async function revokeOrder(ownerId: string, orderId: string) {
  const order = await ownedOrder(ownerId, orderId);
  if (order.source !== "manual") throw new HttpError(409, "Paid orders are refunded, not revoked", "not_manual");
  if (order.status === "revoked") return;
  await db.update(orders).set({ status: "revoked" }).where(eq(orders.id, order.id));
}

/** Gives access back after a revoke, with a new link so the old one stays dead. */
export async function restoreOrder(ownerId: string, orderId: string) {
  const order = await ownedOrder(ownerId, orderId);
  if (order.status !== "revoked") throw new HttpError(409, "Only revoked orders can be restored", "not_revoked");
  await db.update(orders).set({ status: "paid", accessToken: newAccessToken() }).where(eq(orders.id, order.id));
}

export async function productHasOrders(productId: string) {
  const [row] = await db.select({ n: count() }).from(orders).where(eq(orders.productId, productId));
  return (row?.n ?? 0) > 0;
}

export async function downloadsInLastDay(orderId: string) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await db
    .select({ n: count() })
    .from(downloads)
    .where(and(eq(downloads.orderId, orderId), gte(downloads.createdAt, since)));
  return row?.n ?? 0;
}
