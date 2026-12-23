"use server";

import { redirect } from "next/navigation";
import { clientIpHeader } from "@/lib/client-ip";
import { createClient } from "@/lib/supabase/server";

export type BuyState = { error?: string; fieldErrors?: Record<string, string>; values?: { email: string; name: string } };

/** Starts a purchase, then sends the customer to Paystack, or straight to a free product's download. */
export async function buyAction(productId: string, total: number, _prev: BuyState, formData: FormData): Promise<BuyState> {
  const values = { email: String(formData.get("email") ?? ""), name: String(formData.get("name") ?? "") };
  const supabase = await createClient();
  const { data } = await supabase.auth.getSession();
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(await clientIpHeader()) };
  if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;

  const base = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  let res: Response;
  try {
    res = await fetch(`${base}/checkout`, { method: "POST", headers, body: JSON.stringify({ productId, total, ...values }), cache: "no-store" });
  } catch {
    return { error: "We couldn't start the payment. Check your connection and try again.", values };
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of body?.error?.issues ?? []) fieldErrors[String(issue.path?.[0])] ??= String(issue.message);
    if (fieldErrors.email || fieldErrors.name) return { fieldErrors, values };
    return { error: body?.error?.issues ? "Something went wrong. Reload the page and try again." : (body?.error?.message ?? "Something went wrong. Please try again."), values };
  }
  redirect(body.payUrl ?? `/download/${encodeURIComponent(body.token)}`);
}
