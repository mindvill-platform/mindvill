import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, like } from "drizzle-orm";
import { db } from "../db/index.js";
import { env } from "../env.js";
import { productFiles, products, stores, type Product, type ProductFile } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { slugify } from "../lib/slug.js";
import { productHasOrders } from "./orders.js";
import {
  BUCKETS, COVER_MAX_BYTES, COVER_TYPES, cleanFileName, isBlockedFile, productFileMaxBytes, safeFileName, storage,
} from "../lib/storage.js";

export const MIN_PRICE_KOBO = 10_000; // ₦100. Free products use 0.
export const MAX_FILES_PER_PRODUCT = 20;

// ---------- Helpers ----------
function isUniqueViolation(error: unknown) {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}

async function requireStore(ownerId: string) {
  const [store] = await db.select().from(stores).where(eq(stores.ownerId, ownerId));
  if (!store) throw new HttpError(409, "Create your store first", "no_store");
  return store;
}

/** The product, if it belongs to this seller's store. 404 otherwise (never reveal others' products). */
export async function getOwnedProduct(ownerId: string, productId: string) {
  const [row] = await db
    .select({ product: products, storeId: stores.id })
    .from(products)
    .innerJoin(stores, eq(products.storeId, stores.id))
    .where(and(eq(products.id, productId), eq(stores.ownerId, ownerId)));
  if (!row) throw new HttpError(404, "Product not found", "not_found");
  return row.product;
}

async function activeFiles(productId: string) {
  return db
    .select()
    .from(productFiles)
    .where(and(eq(productFiles.productId, productId), eq(productFiles.isActive, true)))
    .orderBy(asc(productFiles.createdAt));
}

/** A product with its files, as the API returns it. */
export async function productDetail(product: Product) {
  const files = await activeFiles(product.id);
  return {
    ...product,
    files,
    // A takedown blocks publishing whatever else is true, so the seller sees it first
    publishProblems: [
      ...(product.blockedAt ? [`Taken down by the ${env.brandName} team: ${product.blockReason}`] : []),
      ...publishProblems(product, files.length),
    ],
    limits: { maxFileMb: Math.round(productFileMaxBytes() / 1024 / 1024), maxFiles: MAX_FILES_PER_PRODUCT },
  };
}

async function uniqueSlug(storeId: string, title: string, excludeId?: string) {
  const base = slugify(title) || "product";
  const taken = new Set(
    (
      await db
        .select({ id: products.id, slug: products.slug })
        .from(products)
        .where(and(eq(products.storeId, storeId), like(products.slug, `${base}%`)))
    )
      .filter((p) => p.id !== excludeId)
      .map((p) => p.slug),
  );
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** Why a product can't be published yet, or an empty list if it can. */
export function publishProblems(product: Product, fileCount: number) {
  const problems: string[] = [];
  if (product.price !== 0 && product.price < MIN_PRICE_KOBO) problems.push("Set a price of at least ₦100, or ₦0 for a free product");
  if (!isDeliverable(product, fileCount)) {
    problems.push(product.kind === "service" ? "Say what happens after someone pays" : "Upload at least one file for buyers to download");
  }
  return problems;
}

/** Whether a buyer would get something: files for a digital product, the next steps for a service. */
export function isDeliverable(product: Pick<Product, "kind" | "nextSteps">, fileCount: number) {
  return product.kind === "service" ? !!product.nextSteps : fileCount > 0;
}

// ---------- Products ----------
export async function listProducts(ownerId: string) {
  const store = await requireStore(ownerId);
  const rows = await db
    .select({ product: products, fileCount: count(productFiles.id) })
    .from(products)
    .leftJoin(productFiles, and(eq(productFiles.productId, products.id), eq(productFiles.isActive, true)))
    .where(eq(products.storeId, store.id))
    .groupBy(products.id)
    .orderBy(desc(products.createdAt));
  return rows.map((r) => ({ ...r.product, fileCount: Number(r.fileCount) }));
}

export async function createProduct(
  ownerId: string,
  input: { kind: Product["kind"]; title: string; price: number; description: string | null; nextSteps: string | null },
) {
  const store = await requireStore(ownerId);
  // Retry if two products with the same title are created at the same moment
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const [product] = await db
        .insert(products)
        .values({ storeId: store.id, ...input, slug: await uniqueSlug(store.id, input.title), currency: store.currency })
        .returning();
      return product!;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new HttpError(409, "Couldn't create the product. Please try again.", "conflict");
}

export async function updateProduct(
  ownerId: string,
  productId: string,
  changes: { title?: string | undefined; price?: number | undefined; description?: string | null | undefined; nextSteps?: string | null | undefined; status?: Product["status"] | undefined },
) {
  const product = await getOwnedProduct(ownerId, productId);
  const next = { ...product, ...Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined)) } as Product;

  if (changes.status === "published" && product.blockedAt) {
    throw new HttpError(403, "This product was taken down, so it can't be published. See the reason above.", "product_blocked");
  }
  if (changes.status === "published" || (product.status === "published" && changes.status === undefined)) {
    const problems = publishProblems(next, (await activeFiles(productId)).length);
    if (problems.length) throw new HttpError(400, problems.join(". "), "cannot_publish");
  }

  // People who already paid still need to know what to do, published or not
  if (product.kind === "service" && changes.nextSteps === null && (await productHasOrders(productId))) {
    throw new HttpError(400, "People have bought this service, so keep a message telling them what to do next.", "next_steps_needed");
  }

  const set: Partial<Product> = {};
  if (changes.title !== undefined) {
    set.title = changes.title;
    // Keep the product link in step with the title while it's a draft. Once published,
    // the link stays put so buyers' links keep working.
    if (product.status === "draft") set.slug = await uniqueSlug(product.storeId, changes.title, product.id);
  }
  if (changes.price !== undefined) set.price = changes.price;
  if (changes.description !== undefined) set.description = changes.description;
  if (changes.nextSteps !== undefined) set.nextSteps = changes.nextSteps;
  if (changes.status !== undefined) set.status = changes.status;

  const [updated] = await db.update(products).set(set).where(eq(products.id, productId)).returning();
  return updated!;
}

export async function deleteProduct(ownerId: string, productId: string) {
  const product = await getOwnedProduct(ownerId, productId);
  // Buyers keep their files forever, so a product with orders stays (orders.product_id is restrict).
  if (await productHasOrders(productId)) {
    throw new HttpError(
      409,
      "People have bought this product or started paying for it, so it can't be deleted. Unpublish it to hide it from your store.",
      "has_orders",
    );
  }
  const files = await db.select().from(productFiles).where(eq(productFiles.productId, productId));
  await db.delete(products).where(eq(products.id, productId)); // product_files cascade
  await removeObjects(BUCKETS.files, files.map((f) => f.storagePath));
  if (product.coverImagePath) await removeObjects(BUCKETS.covers, [product.coverImagePath]);
}

async function removeObjects(bucket: string, paths: string[]) {
  if (!paths.length) return;
  const { error } = await storage().from(bucket).remove(paths);
  // The database row is already gone; a leftover object only costs storage. Log it.
  if (error) console.warn(`[storage] Couldn't remove ${paths.length} object(s) from ${bucket}: ${error.message}`);
}

// ---------- Uploads ----------
function refuseProgram(fileName: string) {
  if (isBlockedFile(fileName)) throw new HttpError(400, "Programs like .exe can't be sold for safety. Zip them or choose another format.", "file_type_blocked");
}

type UploadRequest = { kind: "file" | "cover"; fileName: string; sizeBytes: number; mimeType: string };

/** Checks an upload and returns a one-time link the browser uploads to directly. */
export async function createUpload(ownerId: string, productId: string, req: UploadRequest) {
  const product = await getOwnedProduct(ownerId, productId);

  if (req.kind === "file") {
    refuseProgram(req.fileName);
    if (req.sizeBytes > productFileMaxBytes()) throw new HttpError(400, `Files can be up to ${Math.round(productFileMaxBytes() / 1024 / 1024)} MB`, "file_too_large");
    if ((await activeFiles(productId)).length >= MAX_FILES_PER_PRODUCT) throw new HttpError(400, `A product can have up to ${MAX_FILES_PER_PRODUCT} files. Zip some together.`, "too_many_files");
  } else {
    if (!COVER_TYPES.includes(req.mimeType)) throw new HttpError(400, "Use a JPG, PNG or WebP image", "cover_type");
    if (req.sizeBytes > COVER_MAX_BYTES) throw new HttpError(400, "Cover images can be up to 5 MB", "cover_too_large");
  }

  const bucket = req.kind === "file" ? BUCKETS.files : BUCKETS.covers;
  const path = `${product.storeId}/${product.id}/${randomUUID()}/${safeFileName(req.fileName)}`;
  const { data, error } = await storage().from(bucket).createSignedUploadUrl(path);
  if (error || !data) {
    if (isMissingBucket(error)) {
      console.error(`[storage] Bucket "${bucket}" doesn't exist in this Supabase project. Run: cd server && npm run storage:setup`);
      throw new HttpError(503, "File uploads aren't set up yet. Please try again later.", "storage_not_configured");
    }
    console.error(`[storage] createSignedUploadUrl failed: ${error?.message}`);
    throw new HttpError(502, "Couldn't start the upload. Please try again.", "storage_error");
  }
  return { bucket, path, token: data.token, signedUrl: data.signedUrl };
}

/** Supabase Storage answers "The related resource does not exist" / "Bucket not found" when a bucket is missing. */
function isMissingBucket(error: unknown) {
  const message = (error as { message?: string } | null)?.message ?? "";
  return /related resource does not exist|bucket not found/i.test(message);
}

/** Reads what actually landed in storage, so we never trust the browser's word for it. */
async function storedObject(bucket: string, path: string) {
  const { data, error } = await storage().from(bucket).info(path);
  if (error || !data) throw new HttpError(400, "We couldn't find the uploaded file. Please upload it again.", "upload_not_found");
  return data as { size?: number; contentType?: string; metadata?: { size?: number; mimetype?: string } };
}

function assertOwnPath(product: Product, path: string) {
  if (!path.startsWith(`${product.storeId}/${product.id}/`) || path.includes("..")) {
    throw new HttpError(400, "That upload doesn't belong to this product", "bad_path");
  }
}

export async function confirmFile(ownerId: string, productId: string, input: { path: string; fileName: string; mimeType: string | null }) {
  const product = await getOwnedProduct(ownerId, productId);
  assertOwnPath(product, input.path);
  refuseProgram(input.fileName); // it can differ from the name the upload was started with

  const [existing] = await db.select().from(productFiles).where(eq(productFiles.storagePath, input.path));
  if (existing) return existing; // confirming twice is harmless

  const info = await storedObject(BUCKETS.files, input.path);
  const size = info.size ?? info.metadata?.size;
  if (typeof size !== "number") throw new HttpError(502, "Couldn't read the uploaded file. Please try again.", "storage_error");
  if (size > productFileMaxBytes()) {
    await removeObjects(BUCKETS.files, [input.path]);
    throw new HttpError(400, "That file is too large", "file_too_large");
  }

  const [file] = await db
    .insert(productFiles)
    .values({ productId, fileName: cleanFileName(input.fileName).slice(0, 200) || "file", storagePath: input.path, sizeBytes: size, mimeType: input.mimeType })
    .returning();
  return file!;
}

export async function deleteFile(ownerId: string, productId: string, fileId: string) {
  const product = await getOwnedProduct(ownerId, productId);
  const files = await activeFiles(productId);
  const file = files.find((f) => f.id === fileId);
  if (!file) throw new HttpError(404, "File not found", "not_found");
  // A service can have files too (a brief to fill in, say), but doesn't depend on them
  if (product.kind === "digital" && files.length === 1 && (product.status === "published" || (await productHasOrders(productId)))) {
    throw new HttpError(409, "This is the product's only file. Upload another one first.", "last_file");
  }
  await db.delete(productFiles).where(eq(productFiles.id, fileId));
  await removeObjects(BUCKETS.files, [file.storagePath]);
}

/** A 2-minute link for the seller to check their own file. */
export async function fileDownloadUrl(ownerId: string, productId: string, fileId: string) {
  await getOwnedProduct(ownerId, productId);
  const [file] = await db
    .select()
    .from(productFiles)
    .where(and(eq(productFiles.id, fileId), eq(productFiles.productId, productId)));
  if (!file) throw new HttpError(404, "File not found", "not_found");
  const { data, error } = await storage().from(BUCKETS.files).createSignedUrl(file.storagePath, 120, { download: file.fileName });
  if (error || !data) throw new HttpError(502, "Couldn't create a download link", "storage_error");
  return data.signedUrl;
}

export async function setCover(ownerId: string, productId: string, path: string) {
  const product = await getOwnedProduct(ownerId, productId);
  assertOwnPath(product, path);
  const info = await storedObject(BUCKETS.covers, path);
  const type = info.contentType ?? info.metadata?.mimetype;
  if (type && !COVER_TYPES.includes(type)) {
    await removeObjects(BUCKETS.covers, [path]);
    throw new HttpError(400, "Use a JPG, PNG or WebP image", "cover_type");
  }
  const url = storage().from(BUCKETS.covers).getPublicUrl(path).data.publicUrl;
  const [updated] = await db
    .update(products)
    .set({ coverImagePath: path, coverImageUrl: url })
    .where(eq(products.id, productId))
    .returning();
  if (product.coverImagePath && product.coverImagePath !== path) await removeObjects(BUCKETS.covers, [product.coverImagePath]);
  return updated!;
}

export async function removeCover(ownerId: string, productId: string) {
  const product = await getOwnedProduct(ownerId, productId);
  const [updated] = await db
    .update(products)
    .set({ coverImagePath: null, coverImageUrl: null })
    .where(eq(products.id, productId))
    .returning();
  if (product.coverImagePath) await removeObjects(BUCKETS.covers, [product.coverImagePath]);
  return updated!;
}

export type { ProductFile };
