import { randomBytes } from "node:crypto";
import { and, count, desc, eq, gte, inArray, ne, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { downloads, orders, products, profiles, stores, type Order, type Product } from "../db/schema.js";
import { env } from "../env.js";
import { HttpError } from "../lib/errors.js";
import { escapeHtml, formatNaira, sendEmail, type Email } from "../lib/email.js";
import { contentsOf, isDeliverable } from "./contents.js";
import { syncOrder } from "./membership.js";
import { requireTeaching } from "./teaching.js";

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
function sellerView(order: Order, product: Pick<Product, "title" | "kind">, downloadCount: number) {
  return {
    id: order.id,
    productId: order.productId,
    productTitle: product.title,
    productKind: product.kind,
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

/** Sends the buyer the link to what they bought. Returns whether the email went out. */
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

const WORDS = {
  digital: { heading: "Your purchase is ready", lead: "Your copy of", ready: "is ready", button: "Get your files", link: "Get it here", subject: "Your purchase", moved: "your copy is now", problem: "Problem with your files?" },
  service: { heading: "Your order is confirmed", lead: "Your order for", ready: "is confirmed", button: "See what happens next", link: "See what happens next", subject: "Order confirmed", moved: "your order is now", problem: "Problem with your order?" },
  course: { heading: "You're in. Start learning", lead: "Your place on", ready: "is ready", button: "Open the course", link: "Open the course", subject: "Your course", moved: "your course is now", problem: "Problem with the course?" },
} as const;

/**
 * The email a buyer gets after paying: their files, their course, or for a service, what to do next. With `moved`,
 * it says the store has moved to the platform, for customers brought over by a CSV import.
 */
export function deliveryEmail(row: { order: Order; product: Pick<Product, "title" | "kind">; store: { name: string }; sellerEmail: string }, moved = false): Email {
  const { order, product, store } = row;

  const link = downloadUrl(order.accessToken);
  const hello = order.buyerName ? `Hi ${order.buyerName.split(" ")[0]},` : "Hi,";
  const paid = moved
    ? `${store.name} has moved their store to ${env.brandName}, and your earlier purchase came with them. No need to pay again.`
    : order.amount > 0
      ? `You paid ${formatNaira(order.amount)}.`
      : "";
  const words = WORDS[product.kind];
  const thing = product.kind === "digital" ? "product" : product.kind;
  const text = [
    hello,
    "",
    `${words.lead} "${product.title}" from ${store.name} ${words.ready}. ${paid}`.trim(),
    "",
    `${words.link}: ${link}`,
    "",
    "Keep this email: the link is yours, and works on any phone or laptop.",
    `Sign up or log in at ${env.siteUrl}/library with ${order.buyerEmail} to see all your purchases in one place.`,
    "",
    `Questions about the ${thing}? Reply to this email to reach ${store.name}.`,
    `${words.problem} Email ${env.supportEmail}.`,
    "",
    `Sold through ${env.brandName}.`,
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f5f7fc;font-family:Arial,Helvetica,sans-serif;color:#0b1230">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
  <p style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#4a5578;margin:0 0 8px">${escapeHtml(store.name)}</p>
  <h1 style="font-size:24px;line-height:1.25;margin:0 0 16px">${words.heading}</h1>
  <p style="font-size:16px;line-height:1.5;margin:0 0 8px">${escapeHtml(hello)}</p>
  <p style="font-size:16px;line-height:1.5;margin:0 0 24px">${words.lead} <strong>${escapeHtml(product.title)}</strong> ${words.ready}. ${escapeHtml(paid)}</p>
  <a href="${link}" style="display:inline-block;background:#315cff;color:#fff;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:999px">${words.button}</a>
  <p style="font-size:14px;line-height:1.5;color:#4a5578;margin:24px 0 0">Keep this email: the link is yours and works on any phone or laptop.
  Log in at <a href="${env.siteUrl}/library" style="color:#315cff">${escapeHtml(env.siteUrl.replace(/^https?:\/\//, ""))}/library</a> with ${escapeHtml(order.buyerEmail)} to see all your purchases.</p>
  <p style="font-size:14px;line-height:1.5;color:#4a5578;margin:16px 0 0">Questions about the ${thing}? Reply to this email to reach ${escapeHtml(store.name)}.
  ${words.problem} Email <a href="mailto:${escapeHtml(env.supportEmail)}" style="color:#315cff">${escapeHtml(env.supportEmail)}</a>.</p>
  <p style="font-size:12px;color:#4a5578;margin:24px 0 0">Sold through ${escapeHtml(env.brandName)}</p>
</div></body></html>`;

  return {
    to: order.buyerEmail,
    subject: moved ? `${product.title}: ${words.moved} on ${env.brandName}` : `${words.subject}: ${product.title}`,
    text,
    html,
    replyTo: row.sellerEmail,
  };
}

// ---------- Seller: manual orders ----------

const NOTHING_TO_GIVE: Record<Product["kind"], [message: string, code: string]> = {
  service: ["Say what happens after someone pays for this service first", "no_next_steps"],
  digital: ["Upload a file to this product first, so there's something to download", "no_files"],
  course: ["Publish a lesson in this course first, so there's something to learn", "no_lessons"],
};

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
  if (product.kind === "course") await requireTeaching(ownerId);
  if (!isDeliverable(product, await contentsOf(product.id))) throw new HttpError(409, ...NOTHING_TO_GIVE[product.kind]);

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

  await syncOrder(order!.id);
  const emailSent = input.sendEmail ? await sendDeliveryEmail(order!.id) : false;
  return { order: sellerView(order!, product, 0), emailSent };
}

export async function listStoreOrders(ownerId: string) {
  const store = await requireStore(ownerId);
  const rows = await db
    .select({ order: orders, product: { title: products.title, kind: products.kind } })
    .from(orders)
    .innerJoin(products, eq(orders.productId, products.id))
    // Checkouts nobody paid for aren't orders to the seller
    .where(and(eq(orders.storeId, store.id), ne(orders.status, "pending")))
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
    orders: rows.map((r) => sellerView(r.order, r.product, byOrder.get(r.order.id) ?? 0)),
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
  await syncOrder(order.id);
}

/** Gives access back after a revoke, with a new link so the old one stays dead. */
export async function restoreOrder(ownerId: string, orderId: string) {
  const order = await ownedOrder(ownerId, orderId);
  if (order.status !== "revoked") throw new HttpError(409, "Only revoked orders can be restored", "not_revoked");
  await db.update(orders).set({ status: "paid", accessToken: newAccessToken() }).where(eq(orders.id, order.id));
  await syncOrder(order.id);
}

export async function productHasOrders(productId: string) {
  const [row] = await db.select({ n: count() }).from(orders).where(eq(orders.productId, productId));
  return (row?.n ?? 0) > 0;
}

export async function downloadsInLastDay(orderId: string, on: Pick<typeof db, "select"> = db) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await on
    .select({ n: count() })
    .from(downloads)
    .where(and(eq(downloads.orderId, orderId), gte(downloads.createdAt, since)));
  return row?.n ?? 0;
}
