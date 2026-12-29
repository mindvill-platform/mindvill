import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { stores, type Store } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { BUCKETS, COVER_MAX_BYTES, COVER_TYPES, removeObjects, safeFileName, startUpload, storage, storedObject } from "../lib/storage.js";

type StoreInput = { name: string; slug: string; bio?: string | null | undefined };

// Postgres unique-violation details, so we can say which field clashed
function uniqueViolation(error: unknown): string | undefined {
  const e = error as { code?: string; constraint_name?: string; cause?: { code?: string; constraint_name?: string } };
  const pg = e?.code === "23505" ? e : e?.cause?.code === "23505" ? e.cause : undefined;
  return pg ? (pg.constraint_name ?? "unknown") : undefined;
}

export async function getStoreByOwner(ownerId: string): Promise<Store | null> {
  const [store] = await db.select().from(stores).where(eq(stores.ownerId, ownerId));
  return store ?? null;
}

export async function isSlugTaken(slug: string): Promise<boolean> {
  const [row] = await db.select({ id: stores.id }).from(stores).where(eq(stores.slug, slug));
  return Boolean(row);
}

export async function createStore(ownerId: string, input: StoreInput): Promise<Store> {
  try {
    const [store] = await db
      .insert(stores)
      .values({ ownerId, name: input.name, slug: input.slug, bio: input.bio ?? null })
      .returning();
    return store!;
  } catch (error) {
    const constraint = uniqueViolation(error);
    if (constraint === "stores_owner_idx") throw new HttpError(409, "You already have a store", "store_exists");
    if (constraint) throw new HttpError(409, "That link is already taken", "slug_taken");
    throw error;
  }
}

export async function updateStore(
  ownerId: string,
  changes: { name?: string | undefined; slug?: string | undefined; bio?: string | null | undefined; feePayer?: "creator" | "customer" | null | undefined },
): Promise<Store> {
  try {
    const [store] = await db.update(stores).set(changes).where(eq(stores.ownerId, ownerId)).returning();
    if (!store) throw new HttpError(404, "You don't have a store yet", "no_store");
    return store;
  } catch (error) {
    if (uniqueViolation(error)) throw new HttpError(409, "That link is already taken", "slug_taken");
    throw error;
  }
}

// ---------- Store picture ----------
// Kept next to the product covers, which anyone can see: <store>/picture/<random>/<name>
const pictureFolder = (store: Store) => `${store.id}/picture/`;

function checkPicture(type: string | undefined, sizeBytes: number | undefined) {
  if (!type || !COVER_TYPES.includes(type)) throw new HttpError(400, "Use a JPG, PNG or WebP image", "picture_type");
  if (!sizeBytes || sizeBytes > COVER_MAX_BYTES) throw new HttpError(400, "Store pictures can be up to 5 MB", "picture_too_large");
}

async function ownStore(ownerId: string) {
  const store = await getStoreByOwner(ownerId);
  if (!store) throw new HttpError(404, "You don't have a store yet", "no_store");
  return store;
}

export async function startPictureUpload(ownerId: string, file: { fileName: string; sizeBytes: number; mimeType: string }) {
  const store = await ownStore(ownerId);
  checkPicture(file.mimeType, file.sizeBytes);
  return startUpload(BUCKETS.covers, `${pictureFolder(store)}${randomUUID()}/${safeFileName(file.fileName)}`);
}

/** Use an uploaded picture, or none, and clear away the one before it. */
export async function setPicture(ownerId: string, path: string | null): Promise<Store> {
  const store = await ownStore(ownerId);
  const bucket = storage().from(BUCKETS.covers);
  let logoUrl: string | null = null;
  if (path !== null) {
    if (!path.startsWith(pictureFolder(store)) || path.includes("..")) throw new HttpError(400, "That upload doesn't belong to your store", "bad_path");
    const info = await storedObject(BUCKETS.covers, path);
    try {
      checkPicture(info.contentType ?? info.metadata?.mimetype, info.size ?? info.metadata?.size);
    } catch (error) {
      await removeObjects(BUCKETS.covers, [path]);
      throw error;
    }
    logoUrl = bucket.getPublicUrl(path).data.publicUrl;
  }
  const [updated] = await db.update(stores).set({ logoUrl }).where(eq(stores.id, store.id)).returning();

  const publicRoot = bucket.getPublicUrl("").data.publicUrl;
  if (store.logoUrl && store.logoUrl !== logoUrl && store.logoUrl.startsWith(publicRoot)) {
    await removeObjects(BUCKETS.covers, [decodeURIComponent(store.logoUrl.slice(publicRoot.length)).replace(/^\/+/, "")]);
  }
  return updated!;
}
