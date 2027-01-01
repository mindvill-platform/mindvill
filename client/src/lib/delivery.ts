import "server-only";
import { brand } from "@/lib/brand";
import { cache } from "react";
import type { AcademyLesson, LessonFile, LessonTitle, ProductKind } from "@/lib/api";

// What a buyer paid for. The secret token in the link is the only key: no session needed.

export type Delivery = {
  order: { buyerEmail: string; buyerName: string | null; amount: number; currency: string; paidAt: string | null };
  store: { name: string; slug: string; logoUrl: string | null };
  product: { kind: ProductKind; title: string; slug: string; coverImageUrl: string | null; description: string | null; isListed: boolean };
  /** For a service: what the seller wants them to do now */
  nextSteps: string | null;
  files: { id: string; fileName: string; sizeBytes: number; mimeType: string | null }[];
  downloadsLeftToday: number;
  /** For a course: its lessons, and which ones they've finished */
  lessons: StudentLesson[];
};
export type StudentLesson = LessonTitle & { done: boolean };
export type DeliveredLesson = { store: { name: string; slug: string }; product: { title: string }; lesson: AcademyLesson & { files: LessonFile[] }; lessons: StudentLesson[] };

function apiBase() {
  const base = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  if (!base) throw new Error("Missing NEXT_PUBLIC_API_URL. See client/.env.example.");
  return base;
}

export class DeliveryError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
  }
}

async function purchaseFetch<T>(path: string): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(`${apiBase()}/delivery/${path}`, { cache: "no-store" });
  } catch {
    throw new DeliveryError(503, "api_unreachable", `We couldn't reach ${brand.name}. Please try again.`);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new DeliveryError(res.status, "error", "Something went wrong loading your purchase.");
  return (await res.json()) as T;
}

/** The purchase behind a download link, or null if the link isn't valid (unknown, refunded or revoked). */
export const getDelivery = cache((token: string) => purchaseFetch<Delivery>(encodeURIComponent(token)));

/** One lesson of a course they bought, or null if the link or the lesson isn't valid */
export const getDeliveredLesson = cache((token: string, lessonId: string) =>
  purchaseFetch<DeliveredLesson>(`${encodeURIComponent(token)}/lessons/${encodeURIComponent(lessonId)}`),
);

export async function finishDeliveredLesson(token: string, lessonId: string) {
  const res = await fetch(`${apiBase()}/delivery/${encodeURIComponent(token)}/lessons/${encodeURIComponent(lessonId)}/done`, {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ done: true }), cache: "no-store",
  });
  if (!res.ok) throw new DeliveryError(res.status, "error", "We couldn't save that. Please try again.");
}

/** A 2-minute signed link for one file. */
export async function createDownload(token: string, fileId: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${apiBase()}/delivery/${encodeURIComponent(token)}/files/${encodeURIComponent(fileId)}`, {
      method: "POST",
      cache: "no-store",
    });
  } catch {
    throw new DeliveryError(503, "api_unreachable", `We couldn't reach ${brand.name}. Please try again.`);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || typeof body?.url !== "string") {
    throw new DeliveryError(res.status, body?.error?.code ?? "error", body?.error?.message ?? "Couldn't start the download.");
  }
  return body.url;
}
