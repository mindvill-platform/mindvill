import "server-only";
import { notFound } from "next/navigation";
import {
  apiFetch, ApiError, type OrderStatus, type ProductStatus, type TicketMessage, type TicketSale, type TicketStatus, type TicketTopic,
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

export type AuditEntry = {
  id: string;
  actorEmail: string;
  action: string;
  targetType: "store" | "product" | "order" | "setting";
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
  recentActions: AuditEntry[];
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
  store: { id: string; name: string; slug: string; bio: string | null; heldAt: string | null; holdReason: string | null; createdAt: string };
  owner: { id: string; email: string; fullName: string | null; phone: string | null; kycStatus: string; role: string; createdAt: string };
  products: AdminProductRow[];
  orders: AdminOrderRow[];
  audit: AuditEntry[];
  legal: { document: string; version: string; context: "signup" | "update" | "checkout"; acceptedAt: string }[];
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
