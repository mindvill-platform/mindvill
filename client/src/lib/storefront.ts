import "server-only";
import { cache } from "react";
import type { AcademyLesson, LessonTitle, ProductKind } from "@/lib/api";
import type { CourseAccess, Ways } from "@/lib/course-access";

// Public storefront data. No session: anyone can read published products.

export type PublicStore = { name: string; slug: string; bio: string | null; logoUrl: string | null };
export type PublicProduct = {
  id: string;
  kind: ProductKind;
  title: string;
  slug: string;
  description: string | null;
  price: number; // kobo
  currency: string;
  coverImageUrl: string | null;
  /** For a course: who can open it */
  courseAccess: CourseAccess | null;
};
export type PublicProductDetail = PublicProduct & {
  contents: { fileCount: number; totalBytes: number; kinds: string[]; lessons: (LessonTitle & { freePreview: boolean })[] };
};

/** open: it can be bought now. courseClosed: the course isn't taking new students. total and fee (kobo) differ from the price when the customer pays the platform fee. */
export type CheckoutInfo = { open: boolean; courseClosed?: boolean; total: number; fee: number };

export class StorefrontError extends Error {
  constructor(public readonly status: number) {
    super(`Storefront request failed (${status})`);
  }
}

async function publicFetch<T>(path: string): Promise<T | null> {
  const base = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  if (!base) throw new Error("Missing NEXT_PUBLIC_API_URL. See client/.env.example.");
  let res: Response;
  try {
    res = await fetch(`${base}/public${path}`, { cache: "no-store" });
  } catch {
    throw new StorefrontError(503);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new StorefrontError(res.status);
  return (await res.json()) as T;
}

// cache(): the page and its metadata share one request
export const getStorefront = cache((slug: string) =>
  publicFetch<{ store: PublicStore; products: PublicProduct[] }>(`/stores/${encodeURIComponent(slug)}`),
);

export const getStorefrontProduct = cache((storeSlug: string, productSlug: string) =>
  publicFetch<{ store: PublicStore; checkout: CheckoutInfo; product: PublicProductDetail; waysIn: Ways | null; moreFromStore: PublicProduct[] }>(
    `/stores/${encodeURIComponent(storeSlug)}/products/${encodeURIComponent(productSlug)}`,
  ),
);

/** A lesson anyone can open, to try the course. Null if it isn't one. */
export const getPreviewLesson = cache((storeSlug: string, productSlug: string, lessonId: string) =>
  publicFetch<{ store: { name: string; slug: string }; product: { title: string; slug: string; price: number }; lesson: AcademyLesson }>(
    `/stores/${encodeURIComponent(storeSlug)}/products/${encodeURIComponent(productSlug)}/lessons/${encodeURIComponent(lessonId)}`,
  ),
);

/** "Pick your price wisely.\n\nThis guide…" → a one-line summary for link previews */
export function summary(text: string | null | undefined, max = 155): string | undefined {
  const flat = (text ?? "").replace(/\s+/g, " ").trim();
  if (!flat) return undefined;
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
}
