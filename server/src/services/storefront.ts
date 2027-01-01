// What buyers can see. Only published products that no admin took down, from stores that
// aren't on hold (a held store reads as not found), and only fields that are safe to show:
// no owner ids, no storage paths, no file names.
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { productFiles, products, stores } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { checkoutInfo } from "./checkout.js";
import { courseFile, publicOutline } from "./courses.js";
import { waysIn } from "./learning.js";

const storeFields = { name: stores.name, slug: stores.slug, bio: stores.bio, logoUrl: stores.logoUrl };
const productFields = {
  id: products.id,
  kind: products.kind,
  title: products.title,
  slug: products.slug,
  description: products.description,
  price: products.price,
  currency: products.currency,
  coverImageUrl: products.coverImageUrl,
  courseAccess: products.courseAccess, // null unless it's a course
};

// A private course is only for people the creator adds, so it isn't in any list
export const notPrivate = sql`${products.courseAccess} is distinct from 'private'`;

async function findStore(slug: string) {
  const [store] = await db.select({ id: stores.id, ...storeFields }).from(stores).where(and(eq(stores.slug, slug), isNull(stores.heldAt))).limit(1);
  if (!store) throw new HttpError(404, "Store not found", "not_found");
  return store;
}

export async function getStorefront(slug: string) {
  const { id, ...store } = await findStore(slug);
  const items = await db
    .select(productFields)
    .from(products)
    .where(and(eq(products.storeId, id), eq(products.status, "published"), isNull(products.blockedAt), notPrivate))
    .orderBy(desc(products.createdAt));
  return { store, products: items };
}

/** File type labels buyers understand: "PDF", "XLSX", "MP4". */
function kindOf(fileName: string, mimeType: string | null) {
  const ext = fileName.includes(".") ? fileName.split(".").pop()!.toUpperCase() : "";
  if (ext && ext.length <= 5) return ext;
  return mimeType?.split("/").pop()?.toUpperCase() ?? "FILE";
}

export async function getStorefrontProduct(storeSlug: string, productSlug: string) {
  const { id, ...store } = await findStore(storeSlug);
  const [product] = await db
    .select(productFields)
    .from(products)
    .where(and(eq(products.storeId, id), eq(products.slug, productSlug), eq(products.status, "published"), isNull(products.blockedAt)))
    .limit(1);
  if (!product) throw new HttpError(404, "Product not found", "not_found");

  const files = await db
    .select({ fileName: productFiles.fileName, sizeBytes: productFiles.sizeBytes, mimeType: productFiles.mimeType })
    .from(productFiles)
    .where(and(eq(productFiles.productId, product.id), eq(productFiles.isActive, true), courseFile))
    .orderBy(asc(productFiles.createdAt));

  const more = await db
    .select(productFields)
    .from(products)
    .where(and(eq(products.storeId, id), eq(products.status, "published"), isNull(products.blockedAt), notPrivate))
    .orderBy(desc(products.createdAt))
    .limit(5);

  return {
    store,
    checkout: await checkoutInfo(id, product),
    waysIn: product.kind === "course" ? await waysIn(product.id) : null,
    product: {
      ...product,
      // What's included, without revealing file names before purchase
      contents: {
        fileCount: files.length,
        totalBytes: files.reduce((sum, f) => sum + f.sizeBytes, 0),
        kinds: [...new Set(files.map((f) => kindOf(f.fileName, f.mimeType)))],
        lessons: product.kind === "course" ? await publicOutline(product.id) : [],
      },
    },
    moreFromStore: more.filter((p) => p.id !== product.id).slice(0, 4),
  };
}
