import {
  pgTable, uuid, text, integer, bigint, boolean, timestamp, pgEnum, index, uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// RLS is enabled on every table with no policies. That blocks Supabase's public
// Data API (the anon key in the browser). The Express server connects with the
// database password, so it keeps full access. Add .enableRLS() to every new table.

// ---------- Enums ----------
export const kycStatus = pgEnum("kyc_status", ["unverified", "pending", "verified", "rejected"]);
export const productStatus = pgEnum("product_status", ["draft", "published", "archived"]);
// paid: the buyer has access. refunded / revoked: access removed. pending: waiting for payment.
export const orderStatus = pgEnum("order_status", ["pending", "paid", "refunded", "revoked"]);
// checkout: paid through Mindvill. manual: the seller gave access (paid by transfer, a gift, a reviewer…)
export const orderSource = pgEnum("order_source", ["checkout", "manual"]);

// ---------- Shared columns ----------
const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};

// ---------- Profiles ----------
// id is the Supabase Auth user id (auth.users.id). The row is created on first login.
export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey(),
  email: text("email").notNull().unique(),
  fullName: text("full_name"),
  phone: text("phone"),
  kycStatus: kycStatus("kyc_status").default("unverified").notNull(),
  ...timestamps,
}).enableRLS();

// ---------- Stores ----------
export const stores = pgTable("stores", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(), // mindvill.com/creator/<slug>
  bio: text("bio"),
  logoUrl: text("logo_url"),
  currency: text("currency").default("NGN").notNull(),
  ...timestamps,
}, (t) => [
  // One store per seller for now. Drop the unique to allow several later.
  uniqueIndex("stores_owner_idx").on(t.ownerId),
]).enableRLS();

// ---------- Products ----------
export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  slug: text("slug").notNull(),
  description: text("description"),
  price: integer("price").notNull(), // smallest unit (kobo): ₦5,000 = 500000
  currency: text("currency").default("NGN").notNull(),
  coverImageUrl: text("cover_image_url"),   // public URL shown to buyers
  coverImagePath: text("cover_image_path"), // where it lives in the product-covers bucket
  status: productStatus("status").default("draft").notNull(),
  ...timestamps,
}, (t) => [
  // slug is unique per store; this index also serves "products by store" lookups
  uniqueIndex("products_store_slug_idx").on(t.storeId, t.slug),
]).enableRLS();

// ---------- Product files (what the buyer downloads) ----------
export const productFiles = pgTable("product_files", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  fileName: text("file_name").notNull(),
  storagePath: text("storage_path").notNull(), // path in a PRIVATE Supabase Storage bucket
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
  mimeType: text("mime_type"),
  isActive: boolean("is_active").default(true).notNull(),
  ...timestamps,
}, (t) => [index("product_files_product_idx").on(t.productId)]).enableRLS();

// ---------- Orders (one product per order) ----------
export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "restrict" }),
  // restrict: a product with orders is archived, never deleted, so buyers keep their files
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "restrict" }),
  buyerEmail: text("buyer_email").notNull(), // lowercased; the library matches on it
  buyerName: text("buyer_name"),
  amount: integer("amount").notNull(), // kobo actually paid (0 for gifts)
  currency: text("currency").default("NGN").notNull(),
  status: orderStatus("status").default("pending").notNull(),
  source: orderSource("source").notNull(),
  // The secret in the buyer's download link: mindvill.com/download/<token>
  accessToken: text("access_token").notNull().unique(),
  paymentReference: text("payment_reference").unique(), // provider reference, once checkout exists
  note: text("note"), // seller's private note on manual orders
  paidAt: timestamp("paid_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  index("orders_store_created_idx").on(t.storeId, t.createdAt),
  index("orders_buyer_email_idx").on(t.buyerEmail),
  index("orders_product_idx").on(t.productId),
]).enableRLS();

// ---------- Downloads (one row per file download, for limits and disputes) ----------
export const downloads = pgTable("downloads", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  fileId: uuid("file_id").references(() => productFiles.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("downloads_order_created_idx").on(t.orderId, t.createdAt)]).enableRLS();

// ---------- Relations (for db.query.* with nested results) ----------
export const profilesRelations = relations(profiles, ({ many }) => ({ stores: many(stores) }));
export const storesRelations = relations(stores, ({ one, many }) => ({
  owner: one(profiles, { fields: [stores.ownerId], references: [profiles.id] }),
  products: many(products),
}));
export const productsRelations = relations(products, ({ one, many }) => ({
  store: one(stores, { fields: [products.storeId], references: [stores.id] }),
  files: many(productFiles),
}));
export const productFilesRelations = relations(productFiles, ({ one }) => ({
  product: one(products, { fields: [productFiles.productId], references: [products.id] }),
}));

// ---------- Types ----------
export type Profile = typeof profiles.$inferSelect;
export type Store = typeof stores.$inferSelect;
export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type ProductFile = typeof productFiles.$inferSelect;
export type Order = typeof orders.$inferSelect;
