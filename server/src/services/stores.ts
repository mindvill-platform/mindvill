import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { stores, type Store } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";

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
