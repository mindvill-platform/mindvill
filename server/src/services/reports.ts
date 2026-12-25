// "Report this product" (Addendum A §12): anyone can report a product from its page; reports
// go to a review queue in the admin panel, where the team dismisses them or takes the product down.
import { and, asc, count, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { productReports, products, stores } from "../db/schema.js";
import { env } from "../env.js";
import { HttpError } from "../lib/errors.js";
import { takeTurns } from "../lib/limit.js";
import { escapeHtml, sendEmail } from "../lib/email.js";
import { recordAudit, type Actor } from "./audit.js";

export const REPORT_REASONS = ["copyright", "scam", "prohibited", "exam_leak", "not_as_described", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REASON_LABELS: Record<ReportReason, string> = {
  copyright: "Uses my work, or someone else's, without permission",
  scam: "A scam, or makes false promises",
  prohibited: "Not allowed on the platform",
  exam_leak: "Leaked exam questions or answers",
  not_as_described: "Not what it says it is",
  other: "Something else",
};

const MAX_PER_IP_PER_DAY = 10;
const MAX_PER_PRODUCT_PER_DAY = 50;

export async function createReport(input: {
  productId: string;
  reason: ReportReason;
  details: string;
  email: string;
  reporterId: string | null;
  ipHash: string | null;
}) {
  const [product] = await db
    .select({ id: products.id, title: products.title, storeId: products.storeId })
    .from(products)
    .innerJoin(stores, eq(products.storeId, stores.id))
    // Only what's on show can be reported; a product already taken down needs no report
    .where(and(eq(products.id, input.productId), eq(products.status, "published"), isNull(products.blockedAt), isNull(stores.heldAt)));
  if (!product) throw new HttpError(404, "Product not found", "not_found");

  const since = new Date(Date.now() - 86_400_000);
  const result = await db.transaction(async (tx) => {
    // By product: its own daily limit covers everyone, whatever address they come from
    await takeTurns(tx, `report:${product.id}`);
    if (input.ipHash) await takeTurns(tx, `report-ip:${input.ipHash}`);
    // The same person reporting the same product again: keep the first report
    const [already] = await tx
      .select({ id: productReports.id })
      .from(productReports)
      .where(and(eq(productReports.productId, product.id), eq(productReports.reporterEmail, input.email), eq(productReports.status, "open")));
    if (already) return { id: already.id, duplicate: true };

    const [byIp] = input.ipHash
      ? await tx.select({ n: count() }).from(productReports).where(and(eq(productReports.ipHash, input.ipHash), gt(productReports.createdAt, since)))
      : [{ n: 0 }];
    const [byProduct] = await tx
      .select({ n: count() })
      .from(productReports)
      .where(and(eq(productReports.productId, product.id), gt(productReports.createdAt, since)));
    if ((byIp?.n ?? 0) >= MAX_PER_IP_PER_DAY || (byProduct?.n ?? 0) >= MAX_PER_PRODUCT_PER_DAY) {
      throw new HttpError(429, "We've had a lot of reports from you today. Please try again tomorrow, or email support.", "too_many_reports");
    }

    const [report] = await tx
      .insert(productReports)
      .values({
        productId: product.id, storeId: product.storeId, reason: input.reason, details: input.details,
        reporterEmail: input.email, reporterId: input.reporterId, ipHash: input.ipHash,
      })
      .returning({ id: productReports.id });
    return { id: report!.id, duplicate: false };
  });
  if (result.duplicate) return result;

  const text = [
    `Thanks for reporting "${product.title}".`,
    `The ${env.brandName} team reviews every report. If the product breaks our rules, we take it down.`,
    `We don't share your name or email with the seller.`,
    `Questions? Reply to this email or write to ${env.supportEmail}.`,
  ].join("\n\n");
  await sendEmail({
    to: input.email,
    subject: `We got your report about "${product.title}"`,
    text,
    html: `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#1d1b17;line-height:1.5">${text
      .split("\n\n")
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join("")}</body></html>`,
    replyTo: env.supportEmail,
  });
  return result;
}

// ---------- Admin ----------
const openOnProduct = sql<number>`(select count(*) from "product_reports" r where r.product_id = "product_reports"."product_id" and r.status = 'open')`.mapWith(Number);

export async function listReports(filter: { status?: "open" | "dismissed" | "actioned" | "all" | undefined }) {
  const status = filter.status ?? "open";
  return db
    .select({
      id: productReports.id,
      reason: productReports.reason,
      details: productReports.details,
      reporterEmail: productReports.reporterEmail,
      status: productReports.status,
      createdAt: productReports.createdAt,
      resolvedAt: productReports.resolvedAt,
      resolutionNote: productReports.resolutionNote,
      openOnProduct: openOnProduct.as("open_on_product"),
      product: { id: products.id, title: products.title, slug: products.slug, blockedAt: products.blockedAt },
      store: { id: stores.id, name: stores.name, slug: stores.slug },
    })
    .from(productReports)
    .innerJoin(products, eq(productReports.productId, products.id))
    .innerJoin(stores, eq(productReports.storeId, stores.id))
    .where(status === "all" ? undefined : eq(productReports.status, status))
    // Products with the most open reports first, then the oldest report
    .orderBy(desc(sql`open_on_product`), asc(productReports.createdAt))
    .limit(100);
}

export async function openReportCount() {
  const [row] = await db.select({ n: count() }).from(productReports).where(eq(productReports.status, "open"));
  return row?.n ?? 0;
}

async function openReport(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], id: string) {
  const [report] = await tx.select().from(productReports).where(eq(productReports.id, id));
  if (!report) throw new HttpError(404, "Report not found", "not_found");
  if (report.status !== "open") throw new HttpError(409, "This report has already been dealt with", "report_closed");
  return report;
}

/** The product is fine: close this report */
export async function dismissReport(actor: Actor, id: string, note: string) {
  return db.transaction(async (tx) => {
    const report = await openReport(tx, id);
    await tx
      .update(productReports)
      .set({ status: "dismissed", resolvedBy: actor.id, resolvedAt: new Date(), resolutionNote: note })
      .where(eq(productReports.id, id));
    await recordAudit(tx, actor, {
      action: "report.dismiss", targetType: "product", targetId: report.productId, reason: note,
      details: { report: id, reason: report.reason },
    });
  });
}

/** Take the product down and close every open report about it */
export async function takeDownReported(actor: Actor, id: string, reason: string) {
  return db.transaction(async (tx) => {
    const report = await openReport(tx, id);
    const [product] = await tx
      .update(products)
      .set({ blockedAt: new Date(), blockReason: reason })
      .where(and(eq(products.id, report.productId), isNull(products.blockedAt)))
      .returning({ title: products.title, status: products.status });
    if (product) {
      await recordAudit(tx, actor, {
        action: "product.block", targetType: "product", targetId: report.productId, reason,
        details: { title: product.title, status: product.status, fromReport: id },
      });
    }
    const closed = await tx
      .update(productReports)
      .set({ status: "actioned", resolvedBy: actor.id, resolvedAt: new Date(), resolutionNote: reason })
      .where(and(eq(productReports.productId, report.productId), eq(productReports.status, "open")))
      .returning({ id: productReports.id });
    await recordAudit(tx, actor, {
      action: "report.action", targetType: "product", targetId: report.productId, reason,
      details: { report: id, closed: closed.length },
    });
    return { closed: closed.length };
  });
}
