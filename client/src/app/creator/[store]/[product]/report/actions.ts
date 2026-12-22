"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { clientIpHeader } from "@/lib/client-ip";

export type ReportState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: { reason: string; details: string; email: string };
  sent?: { duplicate: boolean };
};

export async function reportProductAction(productId: string, _prev: ReportState, formData: FormData): Promise<ReportState> {
  const values = {
    reason: String(formData.get("reason") ?? ""),
    details: String(formData.get("details") ?? ""),
    email: String(formData.get("email") ?? ""),
  };
  if (!z.uuid().safeParse(productId).success) return { error: "This product can't be reported.", values };

  // Signed in or not: a signed-in reporter is known by their account
  const supabase = await createClient();
  const { data } = await supabase.auth.getSession();
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(await clientIpHeader()) };
  if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;

  const base = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  let res: Response;
  try {
    res = await fetch(`${base}/public/products/${productId}/reports`, {
      method: "POST",
      headers,
      body: JSON.stringify({ reason: values.reason, details: values.details, email: values.email || undefined }),
      cache: "no-store",
    });
  } catch {
    return { error: "We couldn't send your report. Check your connection and try again.", values };
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const error = body?.error ?? {};
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of error.issues ?? []) {
      const field = String(issue.path?.[0] ?? "");
      if (field) (fieldErrors[field] ??= []).push(field === "reason" ? "Pick a reason" : issue.message);
    }
    if (Object.keys(fieldErrors).length) return { fieldErrors, values };
    if (res.status === 404) return { error: "This product is no longer on sale, so there's nothing to report.", values };
    return { error: error.message ?? "Something went wrong. Please try again.", values };
  }
  return { sent: { duplicate: Boolean(body?.duplicate) } };
}
