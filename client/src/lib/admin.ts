import "server-only";
import { notFound } from "next/navigation";
import {
  apiFetch, ApiError, type EarningsTotals, type FeeTerms, type OrderStatus, type ProPlan, type ProductStatus, type TicketMessage, type TicketSale, type TicketStatus, type TicketTopic,
} from "./api";
import type { ReportReason } from "./reports";

// The admin API answers 404 to anyone who isn't an admin, so a non-admin sees the normal
// "page not found" and the admin panel isn't advertised.
export async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    return await apiFetch<T>(`/admin${path}`, init);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export type AdminCourse = {
  id: string; title: string; subject: string; summary: string; publishedAt: string | null;
  lessons: { id: string; title: string; chapter: string | null; publishedAt: string | null; hasVideo: boolean; hasQuiz: boolean; finished: number }[];
};
export type AdminLesson = {
  id: string; courseId: string; title: string; chapter: string | null; body: string; videoUrl: string | null; videoMinutes: number | null; quiz: string; publishedAt: string | null;
};

export type AuditEntry = {
  id: string;
  actorEmail: string;
  action: string;
  targetType: "store" | "product" | "order" | "setting" | "academy";
  targetId: string;
  reason: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
};

export type Overview = {
  users: number;
  stores: { total: number; held: number; newThisWeek: number };
  products: { total: number; published: number; blocked: number };
  orders: { paid: number; paidAmount: number; held: number };
  support: { unresolved: number; overdue: number; overduePayout: number };
  reports: { open: number };
  pro: { members: number; paid: number };
  /** What the AI builder cost us this month, in millionths of a US dollar */
  ai: { spentMicros: number; allowanceMicros: number };
  ledger: { transactions: number; balanced: boolean; awaitingSettlement: number; platformFees: number };
  recentActions: AuditEntry[];
};

export type LedgerAccount =
  | "provider_clearing" | "creator_awaiting" | "creator_settled" | "creator_recoverable" | "platform_fee_revenue"
  | "provider_fee_expense" | "fee_waiver_expense" | "refunds_chargebacks" | "referral_payable";
export type LedgerData = {
  accounts: { account: LedgerAccount; balance: number; entries: number }[];
  total: number;
  transactions: number;
  journal: {
    id: string;
    kind: "sale" | "settlement" | "refund" | "chargeback" | "reversal" | "adjustment";
    memo: string;
    reference: string | null;
    storeId: string | null;
    storeName: string | null;
    storeSlug: string | null;
    orderId: string | null;
    reversesId: string | null;
    occurredAt: string;
    createdAt: string;
    entries: { account: LedgerAccount; storeId: string | null; amount: number }[];
  }[];
};

export type AdminStoreRow = {
  id: string;
  name: string;
  slug: string;
  heldAt: string | null;
  holdReason: string | null;
  createdAt: string;
  ownerEmail: string;
  ownerName: string | null;
  productCount: number;
  paidOrders: number;
};

export type AdminProductRow = {
  id: string;
  title: string;
  slug: string;
  price: number;
  status: ProductStatus;
  blockedAt: string | null;
  blockReason: string | null;
  createdAt: string;
  store?: { id: string; name: string; slug: string };
  /** These three come with a store's own page only */
  kind?: "digital" | "service" | "course";
  lessonCount?: number;
  nextSteps?: string | null;
  fileCount?: number;
};

export type AdminOrderRow = {
  id: string;
  buyerEmail: string;
  buyerName: string | null;
  amount: number;
  currency: string;
  status: OrderStatus;
  source: "checkout" | "manual";
  paidAt: string | null;
  createdAt: string;
  heldAt: string | null;
  holdReason: string | null;
  product: { id: string; title: string };
  store: { id: string; name: string; slug: string };
};

export type AdminStoreDetail = {
  store: {
    id: string; name: string; slug: string; bio: string | null; heldAt: string | null; holdReason: string | null; createdAt: string;
    feeWaiverUntil: string | null; feeWaiverLimit: number | null;
  };
  owner: { id: string; email: string; fullName: string | null; phone: string | null; kycStatus: string; role: string; createdAt: string };
  products: AdminProductRow[];
  orders: AdminOrderRow[];
  audit: AuditEntry[];
  legal: { document: string; version: string; context: "signup" | "update" | "checkout"; acceptedAt: string }[];
  earnings: EarningsTotals;
  feeTerms: FeeTerms;
  pro: ProPlan;
  ai: { spentMicros: number; allowanceMicros: number };
};

export type Setting = {
  key: string;
  group: string;
  label: string;
  help: string;
  kind: "percent" | "naira" | "integer" | "choice";
  min?: number;
  max?: number;
  choices?: { value: string; label: string }[];
  default: number | string;
  value: number | string;
  isDefault: boolean;
  updatedAt: string | null;
};

const ACTION_LABELS: Record<string, string> = {
  "store.hold": "Put store on hold",
  "store.release": "Released store",
  "product.block": "Took down product",
  "product.unblock": "Restored product",
  "order.hold": "Put sale on hold",
  "order.release": "Released sale",
  "setting.update": "Changed setting",
  "report.dismiss": "Dismissed a report",
  "report.action": "Acted on a report",
  "store.fee_waiver": "Set a fee waiver",
  "store.fee_waiver_end": "Ended a fee waiver",
  "store.pro_give": "Gave free Pro",
  "store.pro_end": "Ended Pro",
  "academy.course_create": "Added a course",
  "academy.course_update": "Edited a course",
  "academy.course_publish": "Published a course",
  "academy.course_unpublish": "Hid a course",
  "academy.course_delete": "Deleted a course",
  "academy.lesson_create": "Added a lesson",
  "academy.lesson_update": "Edited a lesson",
  "academy.lesson_publish": "Published a lesson",
  "academy.lesson_unpublish": "Hid a lesson",
  "academy.lesson_delete": "Deleted a lesson",
};
export const actionLabel = (action: string) => ACTION_LABELS[action] ?? action;

export const adminDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Lagos",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export type QueueTicket = {
  id: string;
  number: number;
  subject: string;
  topic: TicketTopic;
  status: TicketStatus;
  createdAt: string;
  lastMessageAt: string;
  firstResponseAt: string | null;
  resolvedAt: string | null;
  rating: number | null;
  orderId: string | null;
  creatorEmail: string;
  creatorName: string | null;
  storeId: string | null;
  storeName: string | null;
  overdue: boolean;
};

export type SupportTicketDetail = {
  ticket: QueueTicket & { creatorId: string; ratedAt: string | null; storeSlug: string | null };
  messages: TicketMessage[];
  sale: TicketSale | null;
  otherTickets: { id: string; number: number; subject: string; status: TicketStatus }[];
};

export type SupportMetrics = {
  targetHours: number;
  last30Days: {
    created: number;
    answered: number;
    withinTarget: number;
    medianFirstResponseMin: number | null;
    medianResolutionMin: number | null;
    averageRating: number | null;
    ratings: number;
  };
  queue: { unresolved: number; overdue: number; overduePayout: number };
};

export type AdminReport = {
  id: string;
  reason: ReportReason;
  details: string;
  reporterEmail: string;
  status: "open" | "dismissed" | "actioned";
  createdAt: string;
  resolvedAt: string | null;
  resolutionNote: string | null;
  openOnProduct: number;
  product: { id: string; title: string; slug: string; blockedAt: string | null };
  store: { id: string; name: string; slug: string };
};
