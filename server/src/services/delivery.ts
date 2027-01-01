import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { downloads, orders, productFiles, products, stores } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { takeTurns } from "../lib/limit.js";
import { BUCKETS, storage } from "../lib/storage.js";
import { courseFile, markLesson, readLesson, studentOutline } from "./courses.js";
import { downloadsInLastDay } from "./orders.js";
import { getSetting } from "./settings.js";

// Buyers reach their files with the secret token from their email, no account needed.
// Signed-in buyers also see every purchase made with their email in /library.

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{32,64}$/;

/** A paid order by its token, whatever has happened to the store or the creator's plan since. The same 404 for unknown, refunded and revoked, so tokens can't be probed. */
async function paidOrderByToken(token: string) {
  if (!TOKEN_SHAPE.test(token)) throw new HttpError(404, "This download link isn't valid", "not_found");
  const [row] = await db
    .select({ order: orders, product: products, store: stores })
    .from(orders)
    .innerJoin(products, eq(orders.productId, products.id))
    .innerJoin(stores, eq(orders.storeId, stores.id))
    .where(eq(orders.accessToken, token));
  if (!row || row.order.status !== "paid") throw new HttpError(404, "This download link isn't valid", "not_found");
  return row;
}

function activeFiles(productId: string) {
  return db
    .select({ id: productFiles.id, fileName: productFiles.fileName, sizeBytes: productFiles.sizeBytes, mimeType: productFiles.mimeType, storagePath: productFiles.storagePath, lessonId: productFiles.lessonId })
    .from(productFiles)
    .where(and(eq(productFiles.productId, productId), eq(productFiles.isActive, true), courseFile))
    .orderBy(asc(productFiles.createdAt));
}

/** The download page: what was bought, from whom, and its files. Buyer-safe fields only. */
export async function getDelivery(token: string) {
  const { order, product, store } = await paidOrderByToken(token);
  const files = await activeFiles(product.id);
  return {
    order: { buyerEmail: order.buyerEmail, buyerName: order.buyerName, amount: order.amount, currency: order.currency, paidAt: order.paidAt },
    store: { name: store.name, slug: store.slug, logoUrl: store.logoUrl },
    product: { kind: product.kind, title: product.title, slug: product.slug, coverImageUrl: product.coverImageUrl, description: product.description, isListed: product.status === "published" && !product.blockedAt && !store.heldAt },
    nextSteps: product.kind === "service" ? product.nextSteps : null,
    files: files.filter((f) => !f.lessonId).map(({ storagePath: _, lessonId: __, ...f }) => f), // a page's files are on the page
    lessons: product.kind === "course" ? await studentOutline(product.id, { orderId: order.id }) : [],
    downloadsLeftToday: Math.max(0, (await getSetting("downloads.maxPerDay")) - (await downloadsInLastDay(order.id))),
  };
}

/** A 2-minute signed link for one file, counted against the order's daily limit. */
export async function createDownload(token: string, fileId: string) {
  const { order, product } = await paidOrderByToken(token);
  const file = (await activeFiles(product.id)).find((f) => f.id === fileId);
  if (!file) throw new HttpError(404, "File not found", "not_found");

  const limit = await getSetting("downloads.maxPerDay");
  const { data, error } = await storage().from(BUCKETS.files).createSignedUrl(file.storagePath, 120, { download: file.fileName });
  if (error || !data) {
    console.error(`[delivery] createSignedUrl failed for order ${order.id}: ${error?.message}`);
    throw new HttpError(502, "Couldn't prepare your download. Please try again.", "storage_error");
  }
  await db.transaction(async (tx) => {
    await takeTurns(tx, `download:${order.id}`);
    if ((await downloadsInLastDay(order.id, tx)) >= limit) {
      throw new HttpError(429, "You've reached today's download limit for this purchase. Please try again tomorrow.", "download_limit");
    }
    await tx.insert(downloads).values({ orderId: order.id, fileId: file.id });
  });
  return { url: data.signedUrl };
}

/** One lesson of a course they bought, with the list of the others */
export async function getDeliveredLesson(token: string, lessonId: string) {
  const { order, product, store } = await paidOrderByToken(token);
  const [lesson, lessons] = await Promise.all([readLesson(product.id, lessonId), studentOutline(product.id, { orderId: order.id })]);
  return { store: { name: store.name, slug: store.slug }, product: { title: product.title }, lesson, lessons };
}

export async function markDeliveredLesson(token: string, lessonId: string, done: boolean) {
  const { order, product } = await paidOrderByToken(token);
  await markLesson(product.id, { orderId: order.id }, lessonId, done);
}

/** Every paid purchase made with this email, newest first. */
export async function getLibrary(email: string) {
  const rows = await db
    .select({ order: orders, product: products, store: stores })
    .from(orders)
    .innerJoin(products, eq(orders.productId, products.id))
    .innerJoin(stores, eq(orders.storeId, stores.id))
    .where(and(eq(orders.buyerEmail, email.toLowerCase()), eq(orders.status, "paid")))
    .orderBy(desc(orders.paidAt))
    .limit(500);
  return rows.map(({ order, product, store }) => ({
    id: order.id,
    accessToken: order.accessToken,
    paidAt: order.paidAt,
    amount: order.amount,
    currency: order.currency,
    product: { kind: product.kind, title: product.title, coverImageUrl: product.coverImageUrl },
    store: { name: store.name, slug: store.slug },
  }));
}
