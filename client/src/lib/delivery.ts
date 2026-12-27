import "server-only";
import { brand } from "@/lib/brand";
import { cache } from "react";
import type { ProductKind } from "@/lib/api";

// What a buyer paid for. The secret token in the link is the only key: no session needed.

export type Delivery = {
  order: { buyerEmail: string; buyerName: string | null; amount: number; currency: string; paidAt: string | null };
  store: { name: string; slug: string; logoUrl: string | null };
  product: { kind: ProductKind; title: string; slug: string; coverImageUrl: string | null; description: string | null; isListed: boolean };
  /** For a service: what the seller wants them to do now */
  nextSteps: string | null;
  files: { id: string; fileName: string; sizeBytes: number; mimeType: string | null }[];
  downloadsLeftToday: number;
};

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

/** The purchase behind a download link, or null if the link isn't valid (unknown, refunded or revoked). */
export const getDelivery = cache(async (token: string): Promise<Delivery | null> => {
  let res: Response;
  try {
    res = await fetch(`${apiBase()}/delivery/${encodeURIComponent(token)}`, { cache: "no-store" });
  } catch {
    throw new DeliveryError(503, "api_unreachable", `We couldn't reach ${brand.name}. Please try again.`);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new DeliveryError(res.status, "error", "Something went wrong loading your purchase.");
  return (await res.json()) as Delivery;
});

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
