// CSV import from another platform (Addendum A §11). The browser reads the file and maps its
// columns; the server checks every row (dry run) and then saves them, flagging each record
// with the import it came from.
import { randomUUID } from "node:crypto";
import { and, count, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { imports, orders, products, profiles, stores, type Order } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { takeTurns } from "../lib/limit.js";
import { sendEmails } from "../lib/email.js";
import { fetchRemoteImage } from "../lib/remote-image.js";
import { BUCKETS, storage } from "../lib/storage.js";
import { MIN_PRICE_KOBO } from "./products.js";
import { slugify } from "../lib/slug.js";
import { contentCounts } from "./contents.js";
import { syncOrder } from "./membership.js";
import { deliveryEmail, newAccessToken } from "./orders.js";
import { teachingFor } from "./teaching.js";

export const MAX_PRODUCT_ROWS = 100;
export const MAX_CUSTOMER_ROWS = 500;
const MAX_IMPORTS_PER_DAY = 20;
const MAX_PRICE_KOBO = 1_000_000_000;

export type RowResult = { row: number; status: "ok" | "skip" | "error"; message?: string | undefined; label: string };

async function storeFor(ownerId: string) {
  const [store] = await db.select().from(stores).where(eq(stores.ownerId, ownerId));
  if (!store) throw new HttpError(409, "Create your store first", "no_store");
  if (store.heldAt) throw new HttpError(403, "Your store is on hold, so imports are paused. See the reason on your dashboard.", "store_held");
  return store;
}

async function checkDailyLimit(storeId: string, on: Pick<typeof db, "select"> = db) {
  const [row] = await on
    .select({ n: count() })
    .from(imports)
    .where(and(eq(imports.storeId, storeId), gt(imports.createdAt, new Date(Date.now() - 86_400_000))));
  if ((row?.n ?? 0) >= MAX_IMPORTS_PER_DAY) {
    throw new HttpError(429, `You can run up to ${MAX_IMPORTS_PER_DAY} imports a day. Please try again tomorrow.`, "too_many_imports");
  }
}

export async function listImports(ownerId: string) {
  const [store] = await db.select({ id: stores.id }).from(stores).where(eq(stores.ownerId, ownerId));
  if (!store) return [];
  return db.select().from(imports).where(eq(imports.storeId, store.id)).orderBy(desc(imports.createdAt)).limit(20);
}

// ---------- Parsing what people type in spreadsheets ----------

/** "₦2,500", "NGN 2500.00", "5000.0000" (Selar), "2500", "free" → kobo. null when it isn't a price. */
export function parseNaira(raw: string): number | null {
  const value = raw.trim().toLowerCase();
  if (!value) return null;
  if (value === "free" || value === "0") return 0;
  const cleaned = value.replace(/^(₦|ngn|n)\s*/u, "").replace(/[,\s]/g, "");
  if (!/^\d+(\.\d{1,2}0*)?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };
/** Descriptions exported as HTML: keep the line breaks, drop the tags */
export function plainText(raw: string) {
  return raw
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/\s*(p|div|li|h[1-6])\s*>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#39|amp|lt|gt|quot|apos|nbsp);/g, (_, e: string) => entities[e] ?? "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const clean = (v: string | null | undefined) => (v ?? "").replace(/\s+/g, " ").trim();

/** "2024-03-05", "05/03/2024" (day first, as in Nigeria), or an ISO time. null if it isn't a date. */
export function parseDate(raw: string): Date | null {
  const v = raw.trim();
  if (!v) return null;
  const dmy = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  const date = dmy ? new Date(Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]), 12)) : new Date(v);
  if (Number.isNaN(date.getTime()) || date.getTime() > Date.now() + 86_400_000 || date.getUTCFullYear() < 2000) return null;
  return date;
}

// ---------- Products ----------

export type ProductRowInput = { title?: string | undefined; description?: string | undefined; price?: string | undefined; currency?: string | undefined; coverImageUrl?: string | undefined };

function checkProductRows(rows: ProductRowInput[], existingTitles: Set<string>) {
  const seen = new Set<string>();
  return rows.map((r, i) => {
    const title = clean(r.title);
    const price = parseNaira(r.price ?? "");
    const description = r.description ? plainText(r.description).slice(0, 5000) : null;
    const cover = clean(r.coverImageUrl);
    const currency = clean(r.currency);
    const base = { row: i + 1, label: title || `Row ${i + 1}` };
    const fail = (message: string) => ({ ...base, status: "error" as const, message });

    if (title.length < 2) return fail("Add a title (at least 2 characters)");
    if (title.length > 120) return fail("The title is longer than 120 characters");
    if (currency && !/^(ngn|naira|₦|n)$/i.test(currency)) return fail(`This price is in ${currency.toUpperCase().slice(0, 10)}. Change it to naira in the file, or add the product by hand`);
    if (price === null) return fail(`"${clean(r.price) || "(empty)"}" isn't a price. Use a number like 2500`);
    if (price > MAX_PRICE_KOBO) return fail("The highest price is ₦10,000,000");
    if (price !== 0 && price < MIN_PRICE_KOBO) return fail("The lowest price is ₦100, or 0 for free");
    if (cover && !/^https?:\/\/\S+$/i.test(cover)) return fail("The cover image isn't a link (it should start with https://)");

    const key = title.toLowerCase();
    if (existingTitles.has(key)) return { ...base, status: "skip" as const, message: "You already have a product with this title" };
    if (seen.has(key)) return { ...base, status: "skip" as const, message: "The same title is on an earlier row" };
    seen.add(key);
    return { ...base, status: "ok" as const, data: { title, price, description, cover: cover || null } };
  });
}

export async function importProducts(
  ownerId: string,
  input: { fileName: string; source: string | null; dryRun: boolean; rows: ProductRowInput[] },
) {
  const store = await storeFor(ownerId);
  const existing = await db.select({ title: products.title }).from(products).where(eq(products.storeId, store.id));
  const checked = checkProductRows(input.rows, new Set(existing.map((p) => p.title.toLowerCase())));
  const results: RowResult[] = checked.map((c) => ({ row: c.row, status: c.status, label: c.label, message: "message" in c ? c.message : undefined }));
  if (input.dryRun) return { dryRun: true, rows: results, summary: summarise(results) };

  await checkDailyLimit(store.id);
  const ok = checked.flatMap((c) => (c.status === "ok" ? [c] : []));
  // Product links (slugs) are unique per store: pick them all here, so two similar titles
  // in one file ("Ebook!" and "Ebook?") get different links
  const taken = new Set((await db.select({ slug: products.slug }).from(products).where(eq(products.storeId, store.id))).map((p) => p.slug));
  const slugFor = (title: string) => {
    const base = slugify(title) || "product";
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    taken.add(slug);
    return slug;
  };
  const created = await db.transaction(async (tx) => {
    await takeTurns(tx, `import:${store.id}`);
    await checkDailyLimit(store.id, tx); // again, now that no other import can start
    const [record] = await tx
      .insert(imports)
      .values({ storeId: store.id, createdBy: ownerId, kind: "products", fileName: input.fileName, source: input.source, totalRows: input.rows.length, created: 0, skipped: 0, failed: 0 })
      .returning();
    const made: { row: number; id: string; cover: string | null }[] = [];
    for (const c of ok) {
      // Drafts: the creator still uploads each product's files before publishing it
      const [p] = await tx
        .insert(products)
        .values({
          storeId: store.id, title: c.data.title, price: c.data.price, description: c.data.description,
          slug: slugFor(c.data.title), currency: store.currency, status: "draft", importId: record!.id,
        })
        .returning({ id: products.id });
      made.push({ row: c.row, id: p!.id, cover: c.data.cover });
    }
    return { record: record!, made };
  });

  // Covers after saving, a few at a time: a slow image site shouldn't lose the products
  const coverNotes = new Map<number, string>();
  await inBatches(created.made.filter((m) => m.cover), 5, async (m) => {
    try {
      const image = await fetchRemoteImage(m.cover!);
      const path = `${store.id}/${m.id}/${randomUUID()}/cover.${image.ext}`;
      const { error } = await storage().from(BUCKETS.covers).upload(path, image.bytes, { contentType: image.contentType, upsert: false });
      if (error) throw new Error("We couldn't save it");
      const url = storage().from(BUCKETS.covers).getPublicUrl(path).data.publicUrl;
      await db.update(products).set({ coverImagePath: path, coverImageUrl: url }).where(eq(products.id, m.id));
    } catch (error) {
      coverNotes.set(m.row, `Imported without its cover: ${error instanceof Error ? error.message : "the image couldn't be downloaded"}. Add one on the product.`);
    }
  });

  const finalRows = results.map((r) => (coverNotes.has(r.row) ? { ...r, message: coverNotes.get(r.row) } : r));
  const summary = summarise(finalRows);
  await db.update(imports).set({ created: summary.ok, skipped: summary.skip, failed: summary.error }).where(eq(imports.id, created.record.id));
  return { dryRun: false, importId: created.record.id, rows: finalRows, summary, coversMissing: coverNotes.size };
}

// ---------- Customers ----------

export type CustomerRowInput = { email?: string | undefined; name?: string | undefined; productId?: string | null | undefined; purchasedAt?: string | undefined };

export async function importCustomers(
  ownerId: string,
  input: { fileName: string; source: string | null; dryRun: boolean; sendEmail: boolean; rows: CustomerRowInput[] },
) {
  const store = await storeFor(ownerId);
  const teaching = await teachingFor(ownerId);
  const ownProducts = await db
    .select({
      id: products.id, title: products.title, kind: products.kind, nextSteps: products.nextSteps, status: products.status, blockedAt: products.blockedAt,
      ...contentCounts,
    })
    .from(products)
    .where(eq(products.storeId, store.id));
  const byId = new Map(ownProducts.map((p) => [p.id, p]));

  const emails = [...new Set(input.rows.map((r) => clean(r.email).toLowerCase()).filter((e) => EMAIL.test(e)))];
  const existing = emails.length
    ? await db
        .select({ email: orders.buyerEmail, productId: orders.productId })
        .from(orders)
        .where(and(eq(orders.storeId, store.id), inArray(orders.buyerEmail, emails), eq(orders.status, "paid")))
    : [];
  const has = new Set(existing.map((o) => `${o.email}|${o.productId}`));
  const seen = new Set<string>();

  const checked = input.rows.map((r, i) => {
    const email = clean(r.email).toLowerCase();
    const name = clean(r.name).slice(0, 100) || null;
    const product = r.productId ? byId.get(r.productId) : undefined;
    const base = { row: i + 1, label: email || `Row ${i + 1}` };
    const fail = (message: string) => ({ ...base, status: "error" as const, message });

    if (!EMAIL.test(email)) return fail(email ? `"${email}" isn't an email address` : "No email address");
    if (!product) return fail("Pick which of your products this customer bought");
    if (product.blockedAt) return fail(`"${product.title}" was taken down, so it can't be given out`);
    if (product.status === "archived") return fail(`"${product.title}" is archived`);
    if (product.kind === "service" && !product.nextSteps) return fail(`Say what happens after someone pays for "${product.title}" first`);
    if (product.kind === "digital" && !product.fileCount) return fail(`Upload a file to "${product.title}" first, so there's something to download`);
    if (product.kind === "course" && !product.lessonCount) return fail(`Publish a lesson in "${product.title}" first, so there's something to learn`);
    if (product.kind === "course" && !teaching.allowed) return fail(`"${product.title}" can't take new students until you're on Pro again`);
    const date = r.purchasedAt?.trim() ? parseDate(r.purchasedAt) : null;
    if (r.purchasedAt?.trim() && !date) return fail(`"${clean(r.purchasedAt)}" isn't a date. Use 2024-03-05 or 05/03/2024`);

    const key = `${email}|${product.id}`;
    if (has.has(key)) return { ...base, status: "skip" as const, message: `Already has "${product.title}"` };
    if (seen.has(key)) return { ...base, status: "skip" as const, message: "Same customer and product as an earlier row" };
    seen.add(key);
    return { ...base, status: "ok" as const, message: product.title, data: { email, name, productId: product.id, paidAt: date ?? new Date() } };
  });
  const results: RowResult[] = checked.map((c) => ({ row: c.row, status: c.status, label: c.label, message: c.message }));
  if (input.dryRun) return { dryRun: true, rows: results, summary: summarise(results) };

  await checkDailyLimit(store.id);
  const ok = checked.flatMap((c) => (c.status === "ok" ? [c] : []));
  const { record, made } = await db.transaction(async (tx) => {
    await takeTurns(tx, `import:${store.id}`);
    await checkDailyLimit(store.id, tx); // again, now that no other import can start
    const [record] = await tx
      .insert(imports)
      .values({ storeId: store.id, createdBy: ownerId, kind: "customers", fileName: input.fileName, source: input.source, totalRows: input.rows.length, created: 0, skipped: 0, failed: 0 })
      .returning();
    const made: Order[] = [];
    for (let i = 0; i < ok.length; i += 200) {
      const chunk = ok.slice(i, i + 200);
      made.push(
        ...(await tx
          .insert(orders)
          .values(
            chunk.map((c) => ({
              storeId: store.id, productId: c.data.productId, buyerEmail: c.data.email, buyerName: c.data.name,
              amount: 0, currency: store.currency, status: "paid" as const, source: "manual" as const,
              accessToken: newAccessToken(), note: `Imported from ${input.fileName}`.slice(0, 500), paidAt: c.data.paidAt, importId: record!.id,
            })),
          )
          .returning()),
      );
    }
    return { record: record!, made };
  });

  // Communities find anyone this misses when they open it, so don't fail the import over it
  await inBatches(made, 10, (order) => syncOrder(order.id)).catch((error) => console.error("[community] Imported buyers weren't all matched yet:", error));

  let emailsSent = 0;
  if (input.sendEmail && made.length) {
    const [owner] = await db.select({ email: profiles.email }).from(profiles).where(eq(profiles.id, ownerId));
    emailsSent = await sendEmails(
      made.map((order) => deliveryEmail({ order, product: byId.get(order.productId)!, store, sellerEmail: owner!.email }, true)),
    );
  }
  const summary = summarise(results);
  await db.update(imports).set({ created: summary.ok, skipped: summary.skip, failed: summary.error, emailsSent }).where(eq(imports.id, record.id));
  return { dryRun: false, importId: record.id, rows: results, summary, emailsSent };
}

// ---------- Helpers ----------
function summarise(rows: RowResult[]) {
  return {
    ok: rows.filter((r) => r.status === "ok").length,
    skip: rows.filter((r) => r.status === "skip").length,
    error: rows.filter((r) => r.status === "error").length,
  };
}

async function inBatches<T>(items: T[], size: number, run: (item: T) => Promise<void>) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(run));
}

