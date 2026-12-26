// The admin panel's data and actions.
// Correlated subqueries name the outer table explicitly ("products"."id"): drizzle leaves
// columns unqualified in single-table selects, which would bind to the inner table instead. Every change runs in a transaction with its audit entry,
// so nothing changes without a record of who did it and why.
import { and, count, desc, eq, ilike, isNotNull, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "../db/index.js";
import { orders, platformSettings, products, profiles, stores } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { listAudit, recordAudit, type Actor } from "./audit.js";
import { clearSettingsCache, settingDef, settingProblem } from "./settings.js";
import { supportMetrics } from "./support.js";
import { acceptanceHistory } from "./legal.js";
import { openReportCount } from "./reports.js";
import { builderCost } from "./builder.js";
import { planFor, proOverview } from "./pro.js";
import { feeTerms } from "./fees.js";
import { storeTotals, trialBalance } from "./ledger.js";

const PAGE = 100;

/** "ada" → "%ada%" for ILIKE, with %, _ and \ taken literally */
function contains(q: string) {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

// ---------- Overview ----------
export async function overview() {
  const ledger = await trialBalance();
  const [storeCounts] = await db
    .select({
      total: count(),
      held: sql<number>`count(*) filter (where ${stores.heldAt} is not null)`.mapWith(Number),
      newThisWeek: sql<number>`count(*) filter (where ${stores.createdAt} > now() - interval '7 days')`.mapWith(Number),
    })
    .from(stores);
  const [productCounts] = await db
    .select({
      total: count(),
      published: sql<number>`count(*) filter (where ${products.status} = 'published' and ${products.blockedAt} is null)`.mapWith(Number),
      blocked: sql<number>`count(*) filter (where ${products.blockedAt} is not null)`.mapWith(Number),
    })
    .from(products);
  const [orderCounts] = await db
    .select({
      paid: sql<number>`count(*) filter (where ${orders.status} = 'paid')`.mapWith(Number),
      paidAmount: sql<number>`coalesce(sum(${orders.amount}) filter (where ${orders.status} = 'paid'), 0)`.mapWith(Number),
      held: sql<number>`count(*) filter (where ${orders.heldAt} is not null)`.mapWith(Number),
    })
    .from(orders);
  const [userCount] = await db.select({ total: count() }).from(profiles);

  return {
    users: userCount?.total ?? 0,
    stores: storeCounts ?? { total: 0, held: 0, newThisWeek: 0 },
    products: productCounts ?? { total: 0, published: 0, blocked: 0 },
    orders: orderCounts ?? { paid: 0, paidAmount: 0, held: 0 },
    support: (await supportMetrics()).queue,
    reports: { open: await openReportCount() },
    pro: await proOverview(),
    ai: await builderCost(),
    ledger: {
      transactions: ledger.transactions,
      balanced: ledger.total === 0,
      awaitingSettlement: -(ledger.accounts.find((a) => a.account === "creator_awaiting")?.balance ?? 0),
      platformFees: -(ledger.accounts.find((a) => a.account === "platform_fee_revenue")?.balance ?? 0),
    },
    recentActions: await listAudit({ limit: 8 }),
  };
}

// ---------- Stores ----------
export async function listStores(filter: { q?: string | undefined; held?: boolean | undefined }) {
  const conditions: (SQL | undefined)[] = [
    filter.q ? or(ilike(stores.name, contains(filter.q)), ilike(stores.slug, contains(filter.q)), ilike(profiles.email, contains(filter.q))) : undefined,
    filter.held ? isNotNull(stores.heldAt) : undefined,
  ];
  const rows = await db
    .select({
      id: stores.id,
      name: stores.name,
      slug: stores.slug,
      heldAt: stores.heldAt,
      holdReason: stores.holdReason,
      createdAt: stores.createdAt,
      ownerEmail: profiles.email,
      ownerName: profiles.fullName,
      productCount: sql<number>`(select count(*) from products p where p.store_id = "stores"."id")`.mapWith(Number),
      paidOrders: sql<number>`(select count(*) from orders o where o.store_id = "stores"."id" and o.status = 'paid')`.mapWith(Number),
    })
    .from(stores)
    .innerJoin(profiles, eq(stores.ownerId, profiles.id))
    .where(and(...conditions.filter(Boolean)))
    .orderBy(desc(stores.createdAt))
    .limit(PAGE);
  return rows;
}

export async function getStoreDetail(storeId: string) {
  const [row] = await db
    .select({ store: stores, owner: profiles })
    .from(stores)
    .innerJoin(profiles, eq(stores.ownerId, profiles.id))
    .where(eq(stores.id, storeId));
  if (!row) throw new HttpError(404, "Store not found", "not_found");

  const productRows = await db
    .select({
      id: products.id,
      kind: products.kind,
      nextSteps: products.nextSteps,
      title: products.title,
      slug: products.slug,
      price: products.price,
      status: products.status,
      blockedAt: products.blockedAt,
      blockReason: products.blockReason,
      createdAt: products.createdAt,
      fileCount: sql<number>`(select count(*) from product_files pf where pf.product_id = "products"."id" and pf.is_active)`.mapWith(Number),
    })
    .from(products)
    .where(eq(products.storeId, storeId))
    .orderBy(desc(products.createdAt));

  const { owner, store } = row;
  return {
    store,
    owner: {
      id: owner.id,
      email: owner.email,
      fullName: owner.fullName,
      phone: owner.phone,
      kycStatus: owner.kycStatus,
      role: owner.role,
      createdAt: owner.createdAt,
    },
    products: productRows,
    orders: await listOrders({ storeId }),
    audit: await listAudit({ targetType: "store", targetId: storeId, limit: 20 }),
    legal: await acceptanceHistory(owner.id),
    earnings: await storeTotals(storeId),
    feeTerms: await feeTerms(store),
    pro: await planFor(owner.id),
    ai: await builderCost(owner.id),
  };
}

/** Sets or clears a store's launch fee waiver (Addendum A §3). Either limit, both, or neither. */
export async function setFeeWaiver(actor: Actor, storeId: string, waiver: { until: Date | null; limit: number | null }, reason: string) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(stores).where(eq(stores.id, storeId)).for("update");
    if (!before) throw new HttpError(404, "Store not found", "not_found");
    const [store] = await tx
      .update(stores)
      .set({ feeWaiverUntil: waiver.until, feeWaiverLimit: waiver.limit })
      .where(eq(stores.id, storeId))
      .returning();
    await recordAudit(tx, actor, {
      action: waiver.until || waiver.limit !== null ? "store.fee_waiver" : "store.fee_waiver_end",
      targetType: "store", targetId: storeId, reason,
      details: {
        from: { until: before.feeWaiverUntil, limit: before.feeWaiverLimit },
        to: { until: waiver.until, limit: waiver.limit },
      },
    });
    return store!;
  });
}

export async function holdStore(actor: Actor, storeId: string, reason: string) {
  return db.transaction(async (tx) => {
    const [store] = await tx
      .update(stores)
      .set({ heldAt: new Date(), holdReason: reason })
      .where(and(eq(stores.id, storeId), isNull(stores.heldAt)))
      .returning();
    if (!store) throw await missingOr(tx, stores, storeId, "Store", "This store is already on hold");
    await recordAudit(tx, actor, { action: "store.hold", targetType: "store", targetId: storeId, reason, details: { store: store.slug } });
    return store;
  });
}

export async function releaseStore(actor: Actor, storeId: string, reason: string) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(stores).where(eq(stores.id, storeId));
    if (!before) throw new HttpError(404, "Store not found", "not_found");
    if (!before.heldAt) throw new HttpError(409, "This store isn't on hold", "not_held");
    const [store] = await tx.update(stores).set({ heldAt: null, holdReason: null }).where(eq(stores.id, storeId)).returning();
    await recordAudit(tx, actor, {
      action: "store.release", targetType: "store", targetId: storeId, reason,
      details: { store: before.slug, previousHoldReason: before.holdReason },
    });
    return store!;
  });
}

// ---------- Products ----------
export async function listProducts(filter: { q?: string | undefined; blocked?: boolean | undefined; status?: "draft" | "published" | "archived" | undefined }) {
  const conditions: (SQL | undefined)[] = [
    filter.q ? or(ilike(products.title, contains(filter.q)), ilike(stores.name, contains(filter.q)), ilike(stores.slug, contains(filter.q))) : undefined,
    filter.blocked ? isNotNull(products.blockedAt) : undefined,
    filter.status ? eq(products.status, filter.status) : undefined,
  ];
  return db
    .select({
      id: products.id,
      title: products.title,
      slug: products.slug,
      price: products.price,
      status: products.status,
      blockedAt: products.blockedAt,
      blockReason: products.blockReason,
      createdAt: products.createdAt,
      store: { id: stores.id, name: stores.name, slug: stores.slug },
    })
    .from(products)
    .innerJoin(stores, eq(products.storeId, stores.id))
    .where(and(...conditions.filter(Boolean)))
    .orderBy(desc(products.createdAt))
    .limit(PAGE);
}

export async function blockProduct(actor: Actor, productId: string, reason: string) {
  return db.transaction(async (tx) => {
    const [product] = await tx
      .update(products)
      .set({ blockedAt: new Date(), blockReason: reason })
      .where(and(eq(products.id, productId), isNull(products.blockedAt)))
      .returning();
    if (!product) throw await missingOr(tx, products, productId, "Product", "This product is already taken down");
    await recordAudit(tx, actor, {
      action: "product.block", targetType: "product", targetId: productId, reason,
      details: { title: product.title, status: product.status },
    });
    return product;
  });
}

export async function unblockProduct(actor: Actor, productId: string, reason: string) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(products).where(eq(products.id, productId));
    if (!before) throw new HttpError(404, "Product not found", "not_found");
    if (!before.blockedAt) throw new HttpError(409, "This product isn't taken down", "not_blocked");
    const [product] = await tx.update(products).set({ blockedAt: null, blockReason: null }).where(eq(products.id, productId)).returning();
    await recordAudit(tx, actor, {
      action: "product.unblock", targetType: "product", targetId: productId, reason,
      details: { title: before.title, previousReason: before.blockReason },
    });
    return product!;
  });
}

// ---------- Orders (sales) ----------
export async function listOrders(filter: { q?: string | undefined; held?: boolean | undefined; storeId?: string | undefined }) {
  const conditions: (SQL | undefined)[] = [
    filter.q
      ? or(ilike(orders.buyerEmail, contains(filter.q)), ilike(products.title, contains(filter.q)), ilike(stores.name, contains(filter.q)), eq(orders.paymentReference, filter.q.trim()))
      : ne(orders.status, "pending"), // unpaid checkouts only show in a search, for "I paid but got nothing"
    filter.held ? isNotNull(orders.heldAt) : undefined,
    filter.storeId ? eq(orders.storeId, filter.storeId) : undefined,
  ];
  return db
    .select({
      id: orders.id,
      buyerEmail: orders.buyerEmail,
      buyerName: orders.buyerName,
      amount: orders.amount,
      currency: orders.currency,
      status: orders.status,
      source: orders.source,
      paidAt: orders.paidAt,
      createdAt: orders.createdAt,
      heldAt: orders.heldAt,
      holdReason: orders.holdReason,
      product: { id: products.id, title: products.title },
      store: { id: stores.id, name: stores.name, slug: stores.slug },
    })
    .from(orders)
    .innerJoin(products, eq(orders.productId, products.id))
    .innerJoin(stores, eq(orders.storeId, stores.id))
    .where(and(...conditions.filter(Boolean)))
    .orderBy(desc(orders.createdAt))
    .limit(PAGE);
}

export async function holdOrder(actor: Actor, orderId: string, reason: string) {
  return db.transaction(async (tx) => {
    const [order] = await tx
      .update(orders)
      .set({ heldAt: new Date(), holdReason: reason })
      .where(and(eq(orders.id, orderId), isNull(orders.heldAt)))
      .returning();
    if (!order) throw await missingOr(tx, orders, orderId, "Sale", "This sale is already on hold");
    await recordAudit(tx, actor, {
      action: "order.hold", targetType: "order", targetId: orderId, reason,
      details: { buyerEmail: order.buyerEmail, amount: order.amount },
    });
    return order;
  });
}

export async function releaseOrder(actor: Actor, orderId: string, reason: string) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(orders).where(eq(orders.id, orderId));
    if (!before) throw new HttpError(404, "Sale not found", "not_found");
    if (!before.heldAt) throw new HttpError(409, "This sale isn't on hold", "not_held");
    const [order] = await tx.update(orders).set({ heldAt: null, holdReason: null }).where(eq(orders.id, orderId)).returning();
    await recordAudit(tx, actor, {
      action: "order.release", targetType: "order", targetId: orderId, reason,
      details: { previousHoldReason: before.holdReason },
    });
    return order!;
  });
}

// ---------- Settings ----------
export async function updateSetting(actor: Actor, key: string, value: unknown, reason: string) {
  const def = settingDef(key);
  if (!def) throw new HttpError(404, "Setting not found", "not_found");
  const problem = settingProblem(def, value);
  if (problem) throw new HttpError(400, problem, "invalid_value");

  await db.transaction(async (tx) => {
    const [before] = await tx.select().from(platformSettings).where(eq(platformSettings.key, key));
    await tx
      .insert(platformSettings)
      .values({ key, value, updatedBy: actor.id, updatedAt: new Date() })
      .onConflictDoUpdate({ target: platformSettings.key, set: { value, updatedBy: actor.id, updatedAt: new Date() } });
    await recordAudit(tx, actor, {
      action: "setting.update", targetType: "setting", targetId: key, reason,
      details: { from: before?.value ?? def.default, to: value },
    });
  });
  clearSettingsCache();
}

// ---------- Helpers ----------
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** After a conditional update matched nothing: 404 if the row doesn't exist, else 409 with `conflict`. */
async function missingOr(tx: Tx, table: typeof stores | typeof products | typeof orders, id: string, noun: string, conflict: string) {
  const [row] = await tx.select({ id: table.id }).from(table).where(eq(table.id, id));
  return row ? new HttpError(409, conflict, "already_done") : new HttpError(404, `${noun} not found`, "not_found");
}
