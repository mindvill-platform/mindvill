import {
  pgTable, uuid, text, integer, bigint, boolean, timestamp, pgEnum, index, uniqueIndex, json, jsonb, primaryKey, check,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { ProductDoc } from "../lib/document.js";

// RLS is enabled on every table with no policies. That blocks Supabase's public
// Data API (the anon key in the browser). The Express server connects with the
// database password, so it keeps full access. Add .enableRLS() to every new table.

// ---------- Enums ----------
export const kycStatus = pgEnum("kyc_status", ["unverified", "pending", "verified", "rejected"]);
export const productStatus = pgEnum("product_status", ["draft", "published", "archived"]);
// digital: files the buyer downloads. service: work the seller does for the buyer after they pay.
// course: lessons the buyer reads and watches here. Making and selling one is part of Pro.
export const productKind = pgEnum("product_kind", ["digital", "service", "course"]);
// Who can open a course.
//   open: anyone with a free account        purchase: people who paid its price once
//   members: the store's community          level: members who have reached courseLevel
//   time: members who joined courseDays ago product: people who bought courseProductId
//   private: only people the creator gives access to
// Whatever it's set to, someone with a paid order for the course itself always gets in.
export const courseAccess = pgEnum("course_access", ["open", "purchase", "members", "level", "time", "product", "private"]);
// paid: the buyer has access. refunded / revoked: access removed. pending: waiting for payment.
export const orderStatus = pgEnum("order_status", ["pending", "paid", "refunded", "revoked"]);
// checkout: paid through Mindvill. manual: the seller gave access (paid by transfer, a gift, a reviewer…)
export const orderSource = pgEnum("order_source", ["checkout", "manual"]);
// admin: can open the admin panel. Granted only with `npm run admin:grant` (never through the API).
export const platformRole = pgEnum("platform_role", ["user", "admin"]);
// Support tickets (Addendum A §9). awaiting_creator: support replied and is waiting on the creator.
export const ticketStatus = pgEnum("ticket_status", ["open", "in_progress", "awaiting_creator", "resolved"]);
export const ticketTopic = pgEnum("ticket_topic", ["payout", "sale", "product", "account", "other"]);
export const ticketAuthor = pgEnum("ticket_author", ["creator", "support"]);
// Legal pages (Addendum A §12). signup: ticked on the signup form. update: accepted a new version
// (or a first acceptance after Google sign-in). checkout: a buyer at checkout, once it exists.
export const legalContext = pgEnum("legal_context", ["signup", "update", "checkout"]);
// "Report this product": why someone reported it, and what the team did
export const reportReason = pgEnum("report_reason", ["copyright", "scam", "prohibited", "exam_leak", "not_as_described", "other"]);
// CSV import from another platform (Addendum A §11)
export const importKind = pgEnum("import_kind", ["products", "customers"]);
export const reportStatus = pgEnum("report_status", ["open", "dismissed", "actioned"]);
// Who pays the platform fee on a sale (Addendum A §3). customer: added at checkout, the creator gets the full price.
export const feePayer = pgEnum("fee_payer", ["creator", "customer"]);
// Where a paid sale's money is (Addendum A §4 and §6). Null for sales that never went through a
// payment provider (gifts, transfers the seller recorded, imported customers).
export const settlementStatus = pgEnum("settlement_status", ["awaiting_settlement", "settled", "refunded", "failed", "disputed"]);
// Ledger accounts (Addendum A §6). store_id is set on the creator accounts, null on platform ones.
//   provider_clearing        money collected through the payment provider (debit balance)
//   creator_awaiting         creator earnings not yet in their bank (credit balance)
//   creator_settled          creator earnings settled to their bank (credit balance)
//   creator_recoverable      refunds and chargebacks owed back by a creator after settlement (debit balance)
//   platform_fee_revenue     Mindvill's fee (credit balance)
//   provider_fee_expense     provider fees Mindvill covers, such as on refunded sales (debit balance)
//   fee_waiver_expense       platform fees waived by a launch promotion (debit balance)
//   refunds_chargebacks      money returned to customers through the provider (credit balance)
//   referral_payable         referral commission owed (credit balance), once referrals exist
export const ledgerAccount = pgEnum("ledger_account", [
  "provider_clearing", "creator_awaiting", "creator_settled", "creator_recoverable", "platform_fee_revenue",
  "provider_fee_expense", "fee_waiver_expense", "refunds_chargebacks", "referral_payable",
]);
export const ledgerKind = pgEnum("ledger_kind", ["sale", "settlement", "refund", "chargeback", "reversal", "adjustment"]);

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
  role: platformRole("role").default("user").notNull(),
  // On the Pro plan until this time. Null: never was.
  proUntil: timestamp("pro_until", { withTimezone: true }),
  // When they were welcomed to the Academy. Null: they will be, the first time they open it.
  academyWelcomedAt: timestamp("academy_welcomed_at", { withTimezone: true }),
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
  // Admin hold (Addendum A §4): the store's public pages are paused and the seller sees the reason.
  // On hold while heldAt is set. Buyers who already paid keep their downloads.
  heldAt: timestamp("held_at", { withTimezone: true }),
  holdReason: text("hold_reason"),
  // Who pays the platform fee on this store's sales. Null: the platform default (admin setting).
  feePayer: feePayer("fee_payer"),
  // Launch promotion (Addendum A §3), set by admin: no platform fee until this time passes, or
  // until the store's sales through checkout reach feeWaiverLimit (kobo). Both null: no waiver.
  feeWaiverUntil: timestamp("fee_waiver_until", { withTimezone: true }),
  feeWaiverLimit: bigint("fee_waiver_limit", { mode: "number" }),
  ...timestamps,
}, (t) => [
  // One store per seller for now. Drop the unique to allow several later.
  uniqueIndex("stores_owner_idx").on(t.ownerId),
]).enableRLS();

// ---------- Products ----------
export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  kind: productKind("kind").default("digital").notNull(), // fixed when the product is created
  title: text("title").notNull(),
  slug: text("slug").notNull(),
  description: text("description"),
  // Services: what the buyer reads once they've paid, such as where to send a brief or book a time.
  // Never shown before payment.
  nextSteps: text("next_steps"),
  price: integer("price").notNull(), // smallest unit (kobo): ₦5,000 = 500000
  currency: text("currency").default("NGN").notNull(),
  coverImageUrl: text("cover_image_url"),   // public URL shown to buyers
  coverImagePath: text("cover_image_path"), // where it lives in the product-covers bucket
  status: productStatus("status").default("draft").notNull(),
  // Courses only: who can open it (null for anything else). Only "purchase" has a price.
  courseAccess: courseAccess("course_access"),
  courseLevel: integer("course_level"), // for "level"
  courseDays: integer("course_days"), // for "time"
  courseProductId: uuid("course_product_id").references((): AnyPgColumn => products.id, { onDelete: "set null" }), // for "product"
  // Admin takedown (Addendum A §12): hidden from buyers and can't be republished until an admin
  // restores it. The seller sees the reason. Buyers who already paid keep their downloads.
  blockedAt: timestamp("blocked_at", { withTimezone: true }),
  blockReason: text("block_reason"),
  // Set when the product came from a CSV import (the "imported" flag)
  importId: uuid("import_id").references(() => imports.id, { onDelete: "set null" }),
  ...timestamps,
}, (t) => [
  // slug is unique per store; this index also serves "products by store" lookups
  uniqueIndex("products_store_slug_idx").on(t.storeId, t.slug),
]).enableRLS();

// One CSV import: what was in the file and what came of it
export const imports = pgTable("imports", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  createdBy: uuid("created_by").references(() => profiles.id, { onDelete: "set null" }),
  kind: importKind("kind").notNull(),
  fileName: text("file_name").notNull(),
  source: text("source"), // where it came from: selar, gumroad, paystack, sheet, other
  totalRows: integer("total_rows").notNull(),
  created: integer("created").notNull(),
  skipped: integer("skipped").notNull(),
  failed: integer("failed").notNull(),
  emailsSent: integer("emails_sent").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("imports_store_idx").on(t.storeId, t.createdAt)]).enableRLS();

// ---------- Product files (what the buyer downloads) ----------
export const productFiles = pgTable("product_files", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  fileName: text("file_name").notNull(),
  storagePath: text("storage_path").notNull(), // path in a PRIVATE Supabase Storage bucket
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
  mimeType: text("mime_type"),
  // On one page of a course. Null: it comes with the product as a whole.
  lessonId: uuid("lesson_id").references((): AnyPgColumn => courseLessons.id, { onDelete: "cascade" }),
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
  // Admin hold on one sale (Addendum A §4): its settlement waits. The seller sees the reason.
  heldAt: timestamp("held_at", { withTimezone: true }),
  holdReason: text("hold_reason"),
  // Set when the customer came from a CSV import (the "imported" flag). Imported customers get
  // transactional emails only (their download link), never marketing: they didn't agree to it here.
  importId: uuid("import_id").references(() => imports.id, { onDelete: "set null" }),
  // Money breakdown (Addendum A §6), set when a payment provider confirms the payment. amount is
  // the gross the customer paid. creatorNet is what the creator gets; the ledger has the entries.
  listPrice: integer("list_price"),
  // The fee settings when the customer started paying, so a change mid-payment can't alter the total
  feeQuote: jsonb("fee_quote").$type<{ config: { percent: number; flat: number; cap: number }; waived: boolean }>(),
  providerFee: integer("provider_fee"),
  platformFee: integer("platform_fee"), // charged, after any waiver
  feePayer: feePayer("fee_payer"),
  feeWaived: boolean("fee_waived"),
  creatorNet: integer("creator_net"),
  provider: text("provider"), // monnify, paystack…
  settlementReference: text("settlement_reference"),
  settlementStatus: settlementStatus("settlement_status"),
  expectedSettlementAt: timestamp("expected_settlement_at", { withTimezone: true }),
  settledAt: timestamp("settled_at", { withTimezone: true }),
  refundedAt: timestamp("refunded_at", { withTimezone: true }),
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

// ---------- Platform settings (admin-configurable values, Addendum A §3 and §23) ----------
// One row per setting. Values are checked against server/src/services/settings.ts before saving.
export const platformSettings = pgTable("platform_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: uuid("updated_by").references(() => profiles.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}).enableRLS();

// ---------- Audit log (Addendum A §6): who did what, when and why ----------
// Append-only: the app never updates or deletes rows. actorEmail is copied so the record
// survives the admin's account being removed.
export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: uuid("actor_id").references(() => profiles.id, { onDelete: "set null" }),
  actorEmail: text("actor_email").notNull(),
  action: text("action").notNull(), // e.g. store.hold, product.block, setting.update
  targetType: text("target_type").notNull(), // store, product, order, setting
  targetId: text("target_id").notNull(),
  reason: text("reason"),
  details: jsonb("details"), // before/after values
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("audit_log_created_idx").on(t.createdAt),
  index("audit_log_target_idx").on(t.targetType, t.targetId),
]).enableRLS();

// ---------- Support tickets (Addendum A §9 and §14) ----------
// Timestamps are stored, never typed in: response-time metrics are computed from them.
export const tickets = pgTable("tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  // What people see and quote: MV-1001
  number: integer("number").generatedAlwaysAsIdentity({ startWith: 1001 }).notNull().unique(),
  creatorId: uuid("creator_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  subject: text("subject").notNull(),
  topic: ticketTopic("topic").notNull(),
  status: ticketStatus("status").default("open").notNull(),
  // The sale the ticket is about, if any; support sees it on the ticket
  orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
  firstResponseAt: timestamp("first_response_at", { withTimezone: true }), // first reply from a person on the support team
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }).defaultNow().notNull(),
  rating: integer("rating"), // 1 to 5, asked for once resolved
  ratedAt: timestamp("rated_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  index("tickets_creator_idx").on(t.creatorId, t.lastMessageAt),
  index("tickets_status_created_idx").on(t.status, t.createdAt),
]).enableRLS();

export const ticketMessages = pgTable("ticket_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  ticketId: uuid("ticket_id").notNull().references(() => tickets.id, { onDelete: "cascade" }),
  author: ticketAuthor("author").notNull(),
  authorId: uuid("author_id").references(() => profiles.id, { onDelete: "set null" }),
  authorEmail: text("author_email").notNull(), // kept if the account is removed
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("ticket_messages_ticket_idx").on(t.ticketId, t.createdAt)]).enableRLS();

// Which version of each legal document someone accepted, and when. Rows are only ever added:
// accepting a new version adds a row, so the history stays.
export const legalAcceptances = pgTable("legal_acceptances", {
  id: uuid("id").primaryKey().defaultRandom(),
  // Empty for a guest buyer at checkout; the email says who it was
  userId: uuid("user_id").references(() => profiles.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  document: text("document").notNull(), // terms, privacy, refunds… (server/src/lib/legal.ts)
  version: text("version").notNull(),
  context: legalContext("context").notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }).defaultNow().notNull(),
  ipHash: text("ip_hash"), // a salted hash, not the address itself
  userAgent: text("user_agent"),
}, (t) => [index("legal_acceptances_user_idx").on(t.userId, t.document)]).enableRLS();

export const productReports = pgTable("product_reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  reason: reportReason("reason").notNull(),
  details: text("details").notNull(),
  reporterEmail: text("reporter_email").notNull(),
  reporterId: uuid("reporter_id").references(() => profiles.id, { onDelete: "set null" }),
  ipHash: text("ip_hash"),
  status: reportStatus("status").default("open").notNull(),
  resolvedBy: uuid("resolved_by").references(() => profiles.id, { onDelete: "set null" }),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  resolutionNote: text("resolution_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("product_reports_status_idx").on(t.status, t.createdAt),
  index("product_reports_product_idx").on(t.productId),
]).enableRLS();

// ---------- Ledger (Addendum A §6): double-entry and append-only ----------
// One transaction per money event, with two or more entries that sum to zero (debits positive,
// credits negative, in kobo). The database refuses unbalanced transactions and any update or
// delete (triggers in drizzle/0008_ledger.sql): a mistake is corrected with a reversal.
// idempotencyKey makes a repeated webhook or retry post nothing the second time.
export const ledgerTransactions = pgTable("ledger_transactions", {
  id: uuid("id").primaryKey().defaultRandom(),
  idempotencyKey: text("idempotency_key").notNull().unique(),
  kind: ledgerKind("kind").notNull(),
  storeId: uuid("store_id").references(() => stores.id, { onDelete: "restrict" }),
  orderId: uuid("order_id").references(() => orders.id, { onDelete: "restrict" }),
  reversesId: uuid("reverses_id").references((): AnyPgColumn => ledgerTransactions.id, { onDelete: "restrict" }),
  memo: text("memo").notNull(),
  reference: text("reference"), // provider collection, settlement or refund reference
  createdBy: uuid("created_by").references(() => profiles.id, { onDelete: "set null" }), // null: the system
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(), // when it happened at the provider
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("ledger_tx_store_idx").on(t.storeId, t.occurredAt),
  index("ledger_tx_order_idx").on(t.orderId),
  uniqueIndex("ledger_tx_reverses_idx").on(t.reversesId), // a transaction is reversed at most once
]).enableRLS();

export const ledgerEntries = pgTable("ledger_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  transactionId: uuid("transaction_id").notNull().references(() => ledgerTransactions.id, { onDelete: "restrict" }),
  account: ledgerAccount("account").notNull(),
  storeId: uuid("store_id").references(() => stores.id, { onDelete: "restrict" }),
  amount: bigint("amount", { mode: "number" }).notNull(), // kobo: debit > 0, credit < 0, never 0
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("ledger_entries_tx_idx").on(t.transactionId),
  index("ledger_entries_account_idx").on(t.account, t.storeId),
]).enableRLS();

// ---------- Payout bank accounts ----------
// Where the payment provider sends a creator's share. The full account number stays with the provider.
export const payoutAccounts = pgTable("payout_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  mode: text("mode").notNull(), // test or live: a test account doesn't exist on the live key
  subaccountCode: text("subaccount_code").notNull(), // Paystack's ACCT_…
  bankCode: text("bank_code").notNull(),
  bankName: text("bank_name").notNull(),
  accountLast4: text("account_last4").notNull(),
  accountName: text("account_name").notNull(), // as the bank has it
  ...timestamps,
}, (t) => [uniqueIndex("payout_accounts_store_mode_idx").on(t.storeId, t.mode)]).enableRLS();

// One row per account-name lookup, to limit them
export const bankLookups = pgTable("bank_lookups", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("bank_lookups_store_idx").on(t.storeId, t.createdAt)]).enableRLS();

// ---------- Pro plan ----------
// One row per payment for a month or a year of Pro. profiles.pro_until is what decides access; time an
// admin gives for free only changes that. This is Mindvill's own income, so it isn't in the creators' ledger.
export const proPeriod = pgEnum("pro_period", ["month", "year"]);
export const proPaymentStatus = pgEnum("pro_payment_status", ["pending", "paid", "refunded"]);
export const proPayments = pgTable("pro_payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => profiles.id, { onDelete: "restrict" }),
  period: proPeriod("period").notNull(),
  amount: integer("amount").notNull(), // kobo
  status: proPaymentStatus("status").default("pending").notNull(),
  provider: text("provider").notNull(), // paystack, or paystack-test
  paymentReference: text("payment_reference").notNull().unique(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  // The time this payment bought, set when it's paid
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  refundedAt: timestamp("refunded_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("pro_payments_user_idx").on(t.userId, t.createdAt)]).enableRLS();

// The emails a creator has had about their Pro plan ending. A row for each end date and stage, so
// the daily job never sends the same one twice, and paying for more time starts afresh.
export const proReminders = pgTable("pro_reminders", {
  userId: uuid("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  proUntil: timestamp("pro_until", { withTimezone: true }).notNull(),
  stage: text("stage").notNull(), // see services/reminders.ts
  sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.proUntil, t.stage] })]).enableRLS();

// ---------- Creators' courses ----------
// A course is modules, each holding pages (lessons). A page can also have a chapter heading above it, and
// pages outside any module come first.
export const courseModules = pgTable("course_modules", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  position: integer("position").notNull(), // from 1
  ...timestamps,
}, (t) => [index("course_modules_product_idx").on(t.productId, t.position)]).enableRLS();

// The pages of a product whose kind is "course". Same format as the Academy's lessons.
export const courseLessons = pgTable("course_lessons", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  moduleId: uuid("module_id").references(() => courseModules.id, { onDelete: "set null" }),
  chapter: text("chapter"),
  title: text("title").notNull(),
  body: text("body").notNull(),
  videoUrl: text("video_url"),
  quiz: text("quiz").default("").notNull(),
  position: integer("position").notNull(),
  freePreview: boolean("free_preview").default(false).notNull(), // anyone can open it, to try the course
  publishedAt: timestamp("published_at", { withTimezone: true }), // null: only the creator sees it
  ...timestamps,
}, (t) => [index("course_lessons_product_idx").on(t.productId, t.position)]).enableRLS();

// A row for each lesson a student has finished. Kept per order, because students need no account.
export const courseProgress = pgTable("course_progress", {
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  lessonId: uuid("lesson_id").notNull().references(() => courseLessons.id, { onDelete: "cascade" }),
  doneAt: timestamp("done_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [primaryKey({ columns: [t.orderId, t.lessonId] }), index("course_progress_lesson_idx").on(t.lessonId)]).enableRLS();

// Someone who opened a course with their account instead of buying it (it's free, or comes with a
// community or another product). They keep their place when the course closes to new students.
export const courseEnrolments = pgTable("course_enrolments", {
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  startedAs: courseAccess("started_as").notNull(), // who could open it when they started
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [primaryKey({ columns: [t.productId, t.userId] }), index("course_enrolments_user_idx").on(t.userId)]).enableRLS();

// What they've finished. Buyers' progress is kept with their order, in course_progress.
export const learnerProgress = pgTable("learner_progress", {
  userId: uuid("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  lessonId: uuid("lesson_id").notNull().references(() => courseLessons.id, { onDelete: "cascade" }),
  doneAt: timestamp("done_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.lessonId] }), index("learner_progress_lesson_idx").on(t.lessonId)]).enableRLS();

// ---------- Communities ----------
// A private group run by a Pro creator. free: anyone with an account can join. product: it comes with
// products they choose. Who may do what is decided in one place: services/membership.ts.
export const communityAccess = pgEnum("community_access", ["free", "product"]);
export const memberRole = pgEnum("member_role", ["owner", "moderator", "member"]);
// "Expired" isn't stored: it's an active member whose expires_at has passed.
export const memberStatus = pgEnum("member_status", ["active", "removed", "banned"]);
export const grantKind = pgEnum("grant_kind", ["free", "invite", "order"]);
export const noticeKind = pgEnum("notice_kind", ["comment", "reply", "announcement", "level", "event"]);
export const noticeEmail = pgEnum("notice_email", ["none", "pending", "sending", "sent", "failed"]);

export const communities = pgTable("communities", {
  id: uuid("id").primaryKey().defaultRandom(),
  // One community per store for now, at mindvill.com/community/<store>
  storeId: uuid("store_id").notNull().unique().references(() => stores.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  tagline: text("tagline"),
  about: text("about"),
  coverUrl: text("cover_url"),
  access: communityAccess("access").default("free").notNull(),
  levelNames: jsonb("level_names").$type<string[]>(), // nine names, or null for the usual ones
  leaderboard: boolean("leaderboard").default(true).notNull(),
  publishedAt: timestamp("published_at", { withTimezone: true }), // null: only its owner sees it
  announcedAt: timestamp("announced_at", { withTimezone: true }), // when an announcement was last emailed to everyone
  ...timestamps,
}).enableRLS();

// Products that let their buyers in, and for how long (null: for good)
export const communityProducts = pgTable("community_products", {
  communityId: uuid("community_id").notNull().references(() => communities.id, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  accessDays: integer("access_days"),
  includePast: boolean("include_past").default(false).notNull(), // people who bought before it was added get in too
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [primaryKey({ columns: [t.communityId, t.productId] }), index("community_products_product_idx").on(t.productId)]).enableRLS();

// Every reason someone has to be let in, by email, so buyers without an account yet have theirs waiting.
// order_id is unique: a repeated webhook can't let the same purchase in twice.
export const communityGrants = pgTable("community_grants", {
  id: uuid("id").primaryKey().defaultRandom(),
  communityId: uuid("community_id").notNull().references(() => communities.id, { onDelete: "cascade" }),
  email: text("email").notNull(), // lowercased
  kind: grantKind("kind").notNull(),
  orderId: uuid("order_id").references(() => orders.id, { onDelete: "cascade" }).unique(),
  days: integer("days"), // null: for good
  startsAt: timestamp("starts_at", { withTimezone: true }).defaultNow().notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  revokedFor: text("revoked_for"), // order: refunded or taken back. removed: by the owner or a moderator
}, (t) => [index("community_grants_email_idx").on(t.communityId, t.email)]).enableRLS();

export const communityMembers = pgTable("community_members", {
  id: uuid("id").primaryKey().defaultRandom(), // what other members see, never the account id
  communityId: uuid("community_id").notNull().references(() => communities.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  name: text("name").notNull(), // chosen when they join
  role: memberRole("role").default("member").notNull(),
  status: memberStatus("status").default("active").notNull(),
  joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }), // null: for good
  sourceOrderId: uuid("source_order_id").references(() => orders.id, { onDelete: "set null" }),
  points: integer("points").default(0).notNull(), // likes received from other people
  emailReplies: boolean("email_replies").default(true).notNull(),
  emailAnnouncements: boolean("email_announcements").default(true).notNull(),
  emailEvents: boolean("email_events").default(true).notNull(),
  unsubscribeToken: text("unsubscribe_token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("community_members_user_idx").on(t.communityId, t.userId),
  index("community_members_points_idx").on(t.communityId, t.points),
  index("community_members_account_idx").on(t.userId),
]).enableRLS();

export const communityCategories = pgTable("community_categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  communityId: uuid("community_id").notNull().references(() => communities.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  staffOnly: boolean("staff_only").default(false).notNull(), // only the owner and moderators post here
  position: integer("position").notNull(),
}, (t) => [index("community_categories_idx").on(t.communityId, t.position)]).enableRLS();

// Posts and comments are hidden when they're deleted, not erased, so the likes they earned still count
export const communityPosts = pgTable("community_posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  communityId: uuid("community_id").notNull().references(() => communities.id, { onDelete: "cascade" }),
  categoryId: uuid("category_id").references(() => communityCategories.id, { onDelete: "set null" }),
  authorId: uuid("author_id").notNull().references(() => communityMembers.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  body: text("body").notNull(),
  imagePath: text("image_path"), // in the private bucket
  announcement: boolean("announcement").default(false).notNull(),
  pinnedAt: timestamp("pinned_at", { withTimezone: true }),
  editedAt: timestamp("edited_at", { withTimezone: true }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("community_posts_feed_idx").on(t.communityId, t.createdAt), index("community_posts_author_idx").on(t.authorId)]).enableRLS();

export const communityComments = pgTable("community_comments", {
  id: uuid("id").primaryKey().defaultRandom(),
  postId: uuid("post_id").notNull().references(() => communityPosts.id, { onDelete: "cascade" }),
  parentId: uuid("parent_id").references((): AnyPgColumn => communityComments.id, { onDelete: "cascade" }), // one level of replies
  authorId: uuid("author_id").notNull().references(() => communityMembers.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  editedAt: timestamp("edited_at", { withTimezone: true }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("community_comments_post_idx").on(t.postId, t.createdAt), index("community_comments_author_idx").on(t.authorId)]).enableRLS();

export const communityLikes = pgTable("community_likes", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  communityId: uuid("community_id").notNull().references(() => communities.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => communityMembers.id, { onDelete: "cascade" }),
  postId: uuid("post_id").references(() => communityPosts.id, { onDelete: "cascade" }),
  commentId: uuid("comment_id").references(() => communityComments.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").notNull().references(() => communityMembers.id, { onDelete: "cascade" }), // who gets the point
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("community_likes_post_idx").on(t.postId, t.memberId),
  uniqueIndex("community_likes_comment_idx").on(t.commentId, t.memberId),
  index("community_likes_author_idx").on(t.communityId, t.createdAt, t.authorId),
  check("community_likes_one_thing", sql`num_nonnulls(${t.postId}, ${t.commentId}) = 1`),
]).enableRLS();

export const communityReports = pgTable("community_reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  communityId: uuid("community_id").notNull().references(() => communities.id, { onDelete: "cascade" }),
  postId: uuid("post_id").references(() => communityPosts.id, { onDelete: "cascade" }),
  commentId: uuid("comment_id").references(() => communityComments.id, { onDelete: "cascade" }),
  reporterId: uuid("reporter_id").notNull().references(() => communityMembers.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  status: reportStatus("status").default("open").notNull(),
  resolvedBy: uuid("resolved_by").references(() => communityMembers.id, { onDelete: "set null" }),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("community_reports_idx").on(t.communityId, t.status, t.createdAt),
  uniqueIndex("community_reports_post_idx").on(t.postId, t.reporterId),
  uniqueIndex("community_reports_comment_idx").on(t.commentId, t.reporterId),
  check("community_reports_one_thing", sql`num_nonnulls(${t.postId}, ${t.commentId}) = 1`),
]).enableRLS();

// What the owner and moderators did. Only ever added to; names are copied so it still reads right later.
export const communityLog = pgTable("community_log", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  communityId: uuid("community_id").notNull().references(() => communities.id, { onDelete: "cascade" }),
  actorName: text("actor_name").notNull(),
  action: text("action").notNull(), // ban, unban, remove, role, delete_post, delete_comment, dismiss_report
  targetName: text("target_name"),
  details: text("details"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("community_log_idx").on(t.communityId, t.id)]).enableRLS();

export const communityEvents = pgTable("community_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  communityId: uuid("community_id").notNull().references(() => communities.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  link: text("link"), // Zoom, Google Meet…
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(), // the first time, if it repeats
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  weekly: boolean("weekly").default(false).notNull(),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [index("community_events_idx").on(t.communityId, t.startsAt)]).enableRLS();

export const communityRsvps = pgTable("community_rsvps", {
  eventId: uuid("event_id").notNull().references(() => communityEvents.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => communityMembers.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [primaryKey({ columns: [t.eventId, t.memberId] })]).enableRLS();

// What a member is told, in the app and (if they want) by email. The emails go out in the background from
// here, see services/notices.ts. Another channel, such as WhatsApp, would be another column like email.
export const communityNotices = pgTable("community_notices", {
  id: uuid("id").primaryKey().defaultRandom(),
  communityId: uuid("community_id").notNull().references(() => communities.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => communityMembers.id, { onDelete: "cascade" }), // who it's for
  kind: noticeKind("kind").notNull(),
  text: text("text").notNull(), // "Tolu replied to you in “Pricing”"
  postId: uuid("post_id").references(() => communityPosts.id, { onDelete: "cascade" }),
  commentId: uuid("comment_id").references(() => communityComments.id, { onDelete: "cascade" }),
  eventId: uuid("event_id").references(() => communityEvents.id, { onDelete: "cascade" }),
  onceKey: text("once_key").unique(), // for things to say only once, such as an event's reminder
  readAt: timestamp("read_at", { withTimezone: true }),
  email: noticeEmail("email").default("none").notNull(),
  emailTries: integer("email_tries").default(0).notNull(),
  emailAt: timestamp("email_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("community_notices_member_idx").on(t.memberId, t.createdAt),
  index("community_notices_email_idx").on(t.email, t.createdAt).where(sql`${t.email} in ('pending', 'sending')`),
]).enableRLS();

// ---------- AI product builder ----------
// A chat in which a Pro creator describes a product and the AI writes it. doc is the product as it
// stands (outline, sections, store listing). It becomes a draft in their store when they ask for it.
export const builderChats = pgTable("builder_chats", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  doc: jsonb("doc").$type<ProductDoc>(),
  // The AI still owes an answer: the creator just wrote, or a long job was cut short and can carry on
  pending: boolean("pending").default(false).notNull(),
  // Set while a reply is being written, so two don't run at once. A time, in case the server dies midway.
  busyUntil: timestamp("busy_until", { withTimezone: true }),
  stopRequested: boolean("stop_requested").default(false).notNull(),
  // The product made from it, and the PDF in that product which a later version replaces
  productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
  productFileId: uuid("product_file_id").references(() => productFiles.id, { onDelete: "set null" }),
  ...timestamps,
}, (t) => [index("builder_chats_user_idx").on(t.userId, t.updatedAt), index("builder_chats_product_idx").on(t.productId)]).enableRLS();

// Everything said, in order, never edited: sent back unchanged, it costs a fraction to read again.
// content is a list of OpenAI's input and output items; json rather than jsonb, because jsonb reorders keys.
export const builderRole = pgEnum("builder_role", ["user", "assistant", "tool", "notice"]);
export const builderMessages = pgTable("builder_messages", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  chatId: uuid("chat_id").notNull().references(() => builderChats.id, { onDelete: "cascade" }),
  role: builderRole("role").notNull(),
  text: text("text"), // what the creator typed, or a notice from us
  content: json("content"),
  // Left out of what the AI sees: a message it declined to answer
  excluded: boolean("excluded").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("builder_messages_chat_idx").on(t.chatId, t.id)]).enableRLS();

// What each request to the AI cost us, for the daily and monthly limits. Kept when a chat is deleted.
export const builderUsage = pgTable("builder_usage", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  userId: uuid("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  chatId: uuid("chat_id").references(() => builderChats.id, { onDelete: "set null" }),
  model: text("model").notNull(),
  inputTokens: integer("input_tokens").notNull(),
  cacheWriteTokens: integer("cache_write_tokens").notNull(),
  cacheReadTokens: integer("cache_read_tokens").notNull(),
  outputTokens: integer("output_tokens").notNull(),
  searches: integer("searches").notNull(),
  costMicros: integer("cost_micros").notNull(), // millionths of a US dollar
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("builder_usage_user_idx").on(t.userId, t.createdAt),
  index("builder_usage_time_idx").on(t.createdAt),
  index("builder_usage_chat_idx").on(t.chatId),
]).enableRLS();

// ---------- Rate limits ----------
// How often something happened in its current window. key is a hash, so no email or address is kept.
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  hits: integer("hits").notNull(),
  resetsAt: timestamp("resets_at", { withTimezone: true }).notNull(),
}, (t) => [index("rate_limits_resets_idx").on(t.resetsAt)]).enableRLS();

// ---------- Academy (Pro only) ----------
export const academyCourses = pgTable("academy_courses", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(), // fixed when it's created, so links keep working
  title: text("title").notNull(),
  subject: text("subject").notNull(), // courses are grouped by it: Marketing, Crafts…
  summary: text("summary").notNull(),
  position: integer("position").notNull(),
  publishedAt: timestamp("published_at", { withTimezone: true }), // null: only the team sees it
  ...timestamps,
}).enableRLS();

export const academyLessons = pgTable("academy_lessons", {
  id: uuid("id").primaryKey().defaultRandom(),
  courseId: uuid("course_id").notNull().references(() => academyCourses.id, { onDelete: "restrict" }),
  slug: text("slug").notNull(),
  chapter: text("chapter"), // heading above it in the lesson list
  title: text("title").notNull(),
  body: text("body").notNull(), // the simple format in client/src/lib/lesson-text.ts
  videoUrl: text("video_url"), // the player address, from videoEmbed() in lib/lesson.ts
  videoMinutes: integer("video_minutes"), // how long the video is, if the team said
  quiz: text("quiz").default("").notNull(), // the format in lib/lesson.ts
  position: integer("position").notNull(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [uniqueIndex("academy_lessons_course_slug_idx").on(t.courseId, t.slug)]).enableRLS();

// A row for each lesson a creator has finished
export const academyProgress = pgTable("academy_progress", {
  userId: uuid("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  lessonId: uuid("lesson_id").notNull().references(() => academyLessons.id, { onDelete: "cascade" }),
  doneAt: timestamp("done_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.lessonId] }), index("academy_progress_lesson_idx").on(t.lessonId)]).enableRLS();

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
export type AuditEntry = typeof auditLog.$inferSelect;
export type Ticket = typeof tickets.$inferSelect;
export type TicketMessage = typeof ticketMessages.$inferSelect;
export type LegalAcceptance = typeof legalAcceptances.$inferSelect;
export type ProductReport = typeof productReports.$inferSelect;
export type Import = typeof imports.$inferSelect;
export type AcademyLesson = typeof academyLessons.$inferSelect;
export type CourseLesson = typeof courseLessons.$inferSelect;
export type CourseModule = typeof courseModules.$inferSelect;
export type Community = typeof communities.$inferSelect;
export type CommunityMember = typeof communityMembers.$inferSelect;
export type CommunityEvent = typeof communityEvents.$inferSelect;
export type ProPayment = typeof proPayments.$inferSelect;
export type LedgerTransaction = typeof ledgerTransactions.$inferSelect;
export type LedgerEntry = typeof ledgerEntries.$inferSelect;
export type BuilderChat = typeof builderChats.$inferSelect;
export type BuilderMessage = typeof builderMessages.$inferSelect;
