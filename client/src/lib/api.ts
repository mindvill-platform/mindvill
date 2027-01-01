import "server-only";
import { brand } from "@/lib/brand";
import { createClient } from "./supabase/server";
import type { CourseAccess } from "./course-access";
import type { ProductDoc } from "./document";
import type { FeeConfig, FeePayer } from "./fees";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    /** Field-level problems from the server's validation, e.g. { slug: ["That link is reserved"] } */
    public readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function apiUrl() {
  const url = process.env.NEXT_PUBLIC_API_URL;
  if (!url) throw new Error("Missing NEXT_PUBLIC_API_URL. See client/.env.example.");
  return url.replace(/\/+$/, "");
}

/** The signed-in user's request as it comes back, for route handlers that pass a stream or a file on. */
export async function apiRaw(path: string, init: { method?: string; body?: string; signal?: AbortSignal } = {}): Promise<Response> {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  const headers: Record<string, string> = session ? { Authorization: `Bearer ${session.access_token}` } : {};
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  return fetch(`${apiUrl()}${path}`, { ...init, headers, cache: "no-store" });
}

/**
 * Calls the Mindvill API (Express server) as the signed-in user.
 * The server verifies the token itself, so this only forwards it.
 */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new ApiError(401, "unauthenticated", "You are not signed in");

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.access_token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  let res: Response;
  try {
    res = await fetch(`${apiUrl()}${path}`, { ...init, headers, cache: "no-store" });
  } catch (error) {
    console.error(`[api] Couldn't reach ${path}:`, error);
    throw new ApiError(503, "api_unreachable", `We couldn't reach the ${brand.name} server`);
  }

  if (res.status === 204) return undefined as T; // done, with nothing to say (deleting something)
  const body = await res.json().catch(() => null);
  // A 200 that isn't our JSON means NEXT_PUBLIC_API_URL points at the wrong place, often a
  // Vercel login page (Deployment Protection) or the client site itself.
  if (res.ok && (body === null || typeof body !== "object")) {
    console.error(
      `[api] ${path} returned ${res.status} ${res.headers.get("content-type") ?? "no content type"} ` +
        `from ${res.url}, not JSON. Check NEXT_PUBLIC_API_URL and the API project's Deployment Protection.`,
    );
    throw new ApiError(502, "api_bad_response", `The ${brand.name} server sent an unexpected reply`);
  }
  if (!res.ok) {
    console.error(`[api] ${path} failed with ${res.status} from ${res.url}:`, body?.error?.message ?? body);
    const error = body?.error ?? {};
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of error.issues ?? []) {
      const field = String(issue.path?.[0] ?? "");
      if (field) (fieldErrors[field] ??= []).push(issue.message);
    }
    throw new ApiError(res.status, error.code ?? "error", error.message ?? "Something went wrong", fieldErrors);
  }
  return body as T;
}

// ---------- Response types (mirror server/src/db/schema.ts) ----------
export type Profile = {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  kycStatus: "unverified" | "pending" | "verified" | "rejected";
  role: "user" | "admin";
  createdAt: string;
  updatedAt: string;
};

export type Store = {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  bio: string | null;
  logoUrl: string | null;
  currency: string;
  /** Set while an admin has the store on hold; the seller sees holdReason */
  heldAt: string | null;
  holdReason: string | null;
  /** Who pays the platform fee; null = the platform default */
  feePayer: FeePayer | null;
  /** Launch fee waiver set by admin: no platform fee until this time, or until sales reach the limit (kobo) */
  feeWaiverUntil: string | null;
  feeWaiverLimit: number | null;
  createdAt: string;
  updatedAt: string;
};

// ---------- Earnings (the ledger view, Addendum A §4) ----------
export type FeeTerms = {
  config: FeeConfig;
  /** The payment provider's usual rates: only for estimates before a sale */
  processing: FeeConfig;
  feePayer: FeePayer;
  feePayerIsDefault: boolean;
  waiver: null | { active: boolean; until: string | null; limit: number | null; used: number };
};
export type EarningsTotals = { earned: number; awaitingSettlement: number; settled: number; refunded: number; owedBack: number };
/** 30d: day by day. 12m: month by month. */
export type InsightRange = "7d" | "30d" | "90d" | "12m";
/** online: through checkout. manual: bank transfers and gifts the creator recorded. */
export type InsightSource = "all" | "online" | "manual";
export type InsightPeriod = {
  points: { date: string; earned: number; sales: number }[]; // date: a Lagos day, or the first of a month
  earned: number; sales: number; free: number; customers: number; returning: number;
};
/** earned: what the creator keeps, after fees (kobo) */
export type Insights = {
  range: InsightRange; source: InsightSource; unit: "day" | "month";
  current: InsightPeriod;
  previous: InsightPeriod;
  products: { id: string; title: string; coverImageUrl: string | null; earned: number; sales: number; free: number }[];
  latest: { id: string; productTitle: string; buyerName: string | null; buyerEmail: string; source: "checkout" | "manual"; paidAt: string; free: boolean; earned: number }[];
  downloads: number;
  weekdays: number[]; // orders through checkout, Monday first
  hours: number[]; // the same orders by hour, 0 to 23
  everEarned: number;
};
export type SettlementState = "awaiting_settlement" | "settled" | "refunded" | "failed" | "disputed" | "on_hold";
export type EarningSale = {
  id: string;
  productTitle: string;
  buyerEmail: string;
  paidAt: string | null;
  listPrice: number | null;
  gross: number;
  platformFee: number | null;
  processingFee: number;
  feePayer: FeePayer | null;
  feeWaived: boolean | null;
  creatorNet: number | null;
  provider: string | null;
  reference: string | null;
  status: SettlementState;
  holdReason: string | null;
  expectedSettlementAt: string | null;
  settledAt: string | null;
  settlementReference: string | null;
  refundedAt: string | null;
};
export type ProPayment = {
  id: string; period: "month" | "year"; amount: number; status: "paid" | "refunded"; reference: string;
  paidAt: string; startsAt: string; endsAt: string;
};
/** prices (kobo): null when that period isn't on sale. open: at least one can be bought now. */
export type ProPlan = {
  active: boolean; until: string | null; prices: { month: number | null; year: number | null }; open: boolean; payments: ProPayment[];
  /** The AI product builder is switched on */
  builder: boolean;
  /** The Academy has at least one lesson to open */
  academy: boolean;
  /** Their own courses, and when those close to new lessons and students */
  courses: { count: number; allowed: boolean; closeAt: string | null };
};

// ---------- AI product builder ----------
type BuilderAccess = {
  allowed: boolean; open: boolean;
  /** Of this month of Pro, and when the next one starts */
  usedPercent: number; resetsAt: string;
  /** Of today's share. null when there's no daily limit. */
  today: { usedPercent: number; resetsAt: string } | null;
  /** The limit they've reached */
  paused: "day" | "month" | null;
  /** They need to pay for another month of Pro to get the next allowance */
  lastMonth: boolean;
};
export type BuilderChatRow = { id: string; title: string; updatedAt: string; productId: string | null; sections: number; written: number };
/** Something this creator could make next, picked from their own store. It fills the message box, or opens a chat. */
export type BuilderIdea = {
  id: string; icon: "resume" | "store" | "best" | "write" | "season" | "topic" | "service" | "free" | "step" | "ask";
  label: string; why: string; text: string | null; chatId: string | null;
};
export type BuilderHome = BuilderAccess & { chats: BuilderChatRow[]; ideas: BuilderIdea[] };
export type BuilderPart = { type: "text" | "step"; text: string };
export type BuilderMessage = { id: number; from: "creator" | "ai" | "notice"; parts: BuilderPart[] };
export type BuilderDetail = BuilderAccess & {
  chat: {
    id: string; title: string; doc: ProductDoc | null; product: { id: string; title: string; status: ProductStatus } | null;
    /** The AI still owes an answer */
    pending: boolean;
    /** It's being written now */
    busy: boolean;
  };
  messages: BuilderMessage[];
};
/** minutes: reading and video together. done: only for someone signed in. */
export type LessonOutline = { slug: string; title: string; chapter: string | null; hasVideo: boolean; minutes: number; done?: boolean };
/** A course in the Academy and the names of its lessons */
export type CourseOutline = { slug: string; title: string; subject: string; summary: string; lessons: LessonOutline[] };
/** lastDoneAt: when they last finished a lesson in it */
export type AcademyCourse = CourseOutline & { lastDoneAt: string | null };
export type QuizQuestion = { question: string; options: string[]; answer: number; why: string | null };
export type AcademyLesson = { id: string; title: string; body: string; videoUrl: string | null; quiz: QuizQuestion[] };
/** A Pro creator's course on a shelf */
export type CreatorCourse = {
  id: string; title: string; slug: string; description: string | null; coverImageUrl: string | null; price: number; access: CourseAccess; lessonCount: number;
  store: { name: string; slug: string; logoUrl: string | null };
};
export type PayoutAccount = { bankCode: string; bankName: string; accountLast4: string; accountName: string; updatedAt: string };
export type Wallet = { totals: EarningsTotals; sales: EarningSale[]; terms: FeeTerms; storeHeld: boolean; holdReason: string | null };

export type ProductStatus = "draft" | "published" | "archived";

export type ProductFile = { /** Set when it belongs to one page of a course */ lessonId?: string | null;
  id: string;
  productId: string;
  fileName: string;
  storagePath: string;
  sizeBytes: number;
  mimeType: string | null;
  createdAt: string;
};

/**
 * digital: buyers get files. service: work the seller does, so buyers get a message about what happens
 * next. course: lessons they open here (part of Pro for the seller).
 */
export type ProductKind = "digital" | "service" | "course";
export type Product = {
  id: string;
  storeId: string;
  kind: ProductKind;
  title: string;
  slug: string;
  description: string | null;
  /** For a service: what the buyer reads after paying */
  nextSteps: string | null;
  price: number; // kobo
  currency: string;
  coverImageUrl: string | null;
  status: ProductStatus;
  /** Set while an admin has taken the product down; the seller sees blockReason */
  blockedAt: string | null;
  blockReason: string | null;
  /** Set when it came from a CSV import */
  importId: string | null;
  /** For a course: who can open it, and what that rule needs. null for everything else. */
  courseAccess: CourseAccess | null;
  courseLevel: number | null;
  courseDays: number | null;
  courseProductId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProductDetail = Product & {
  files: ProductFile[];
  /** Why it can't be published yet; empty when it can. */
  publishProblems: string[];
  limits: { maxFileMb: number; maxFiles: number };
};
export type ProductSummary = Product & { fileCount: number; lessonCount: number };

/** Something a buyer can be given: see isDeliverable in server/src/services/contents.ts */
export const hasContents = (p: ProductSummary) => (p.kind === "service" ? !!p.nextSteps : p.kind === "course" ? p.lessonCount > 0 : p.fileCount > 0);

/** Whether a creator can change lessons and take students. until: when that ends (null: never on Pro). */
export type Teaching = { allowed: boolean; until: string | null };
/** A lesson in a list */
export type LessonTitle = { id: string; title: string; module: string | null; chapter: string | null; hasVideo: boolean; hasQuiz: boolean };
/** A lesson in the creator's own list, where they're called pages */
export type OwnLessonTitle = LessonTitle & { moduleId: string | null; freePreview: boolean; publishedAt: string | null; finished: number };
export type CourseModule = { id: string; title: string };
export type LessonFile = { id: string; fileName: string; sizeBytes: number };
export type OwnLesson = {
  id: string; title: string; chapter: string | null; body: string; videoUrl: string | null; quiz: string; questions: QuizQuestion[];
  freePreview: boolean; publishedAt: string | null; moduleId: string | null; files: LessonFile[];
};

export type OrderStatus = "pending" | "paid" | "refunded" | "revoked";
export type Order = {
  id: string;
  productId: string;
  productTitle: string;
  productKind: ProductKind;
  buyerEmail: string;
  buyerName: string | null;
  amount: number; // kobo
  currency: string;
  status: OrderStatus;
  source: "checkout" | "manual";
  note: string | null;
  paidAt: string | null;
  createdAt: string;
  downloadCount: number;
  /** The buyer's download link, while they have access */
  downloadUrl: string | null;
  /** Set while an admin holds this sale */
  heldAt: string | null;
  holdReason: string | null;
  /** Came from a CSV import: an earlier purchase on another platform */
  imported: boolean;
};
export type OrdersResponse = { orders: Order[]; totals: { paidCount: number; paidAmount: number } };

export type LibraryPurchase = {
  id: string;
  accessToken: string;
  paidAt: string | null;
  amount: number;
  currency: string;
  product: { kind: ProductKind; title: string; coverImageUrl: string | null };
  store: { name: string; slug: string };
};

export type TicketStatus = "open" | "in_progress" | "awaiting_creator" | "resolved";
export type TicketTopic = "payout" | "sale" | "product" | "account" | "other";
export type TicketSummary = {
  id: string;
  number: number;
  subject: string;
  topic: TicketTopic;
  status: TicketStatus;
  createdAt: string;
  lastMessageAt: string;
};
export type TicketMessage = {
  id: string;
  author: "creator" | "support";
  /** null on support replies shown to creators */
  authorEmail: string | null;
  body: string;
  createdAt: string;
};
export type TicketSale = {
  id: string;
  buyerEmail: string;
  buyerName: string | null;
  amount: number;
  status: OrderStatus;
  source: "checkout" | "manual";
  paidAt: string | null;
  createdAt: string;
  heldAt: string | null;
  holdReason: string | null;
  productTitle: string;
};
export type TicketDetail = {
  ticket: TicketSummary & { orderId: string | null; firstResponseAt: string | null; resolvedAt: string | null; rating: number | null };
  messages: TicketMessage[];
  sale: TicketSale | null;
};
