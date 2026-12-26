"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { apiFetch, ApiError, type Order, type ProductKind } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { nairaToKobo } from "@/lib/money";

export type GiveAccessState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: { productId: string; buyerEmail: string; buyerName: string; amount: string; note: string; sendEmail: boolean };
  /** Set after a success, so the seller can share the link right away */
  given?: { orderId: string; productTitle: string; productKind: ProductKind; buyerEmail: string; buyerName: string | null; downloadUrl: string; emailSent: boolean };
};
export type OrderActionResult = { ok: true; message?: string } | { ok: false; error: string };

const orderId = z.uuid();

export async function giveAccessAction(_prev: GiveAccessState, formData: FormData): Promise<GiveAccessState> {
  await getCurrentUser();
  const values = {
    productId: String(formData.get("productId") ?? ""),
    buyerEmail: String(formData.get("buyerEmail") ?? ""),
    buyerName: String(formData.get("buyerName") ?? ""),
    amount: String(formData.get("amount") ?? ""),
    note: String(formData.get("note") ?? ""),
    sendEmail: formData.get("sendEmail") === "on",
  };

  const amount = values.amount.trim() === "" ? 0 : nairaToKobo(values.amount);
  if (amount === null) return { fieldErrors: { amount: ["Enter an amount like 5,000"] }, values };
  if (!values.productId) return { fieldErrors: { productId: ["Pick a product"] }, values };

  try {
    const { order, emailSent } = await apiFetch<{ order: Order; emailSent: boolean }>("/orders/manual", {
      method: "POST",
      body: JSON.stringify({
        productId: values.productId,
        buyerEmail: values.buyerEmail,
        buyerName: values.buyerName || null,
        amount,
        note: values.note || null,
        sendEmail: values.sendEmail,
      }),
    });
    refresh();
    return {
      given: {
        orderId: order.id,
        productTitle: order.productTitle,
        productKind: order.productKind,
        buyerEmail: order.buyerEmail,
        buyerName: order.buyerName,
        downloadUrl: order.downloadUrl!,
        emailSent,
      },
    };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.code === "validation_error") return { fieldErrors: error.fieldErrors, values };
      return { error: error.message, values };
    }
    console.error(error);
    return { error: "Something went wrong. Please try again.", values };
  }
}

async function orderCall(id: string, action: "resend" | "revoke" | "restore") {
  await getCurrentUser();
  return apiFetch<{ emailSent?: boolean } | null>(`/orders/${orderId.parse(id)}/${action}`, { method: "POST" });
}

function failure(error: unknown): OrderActionResult {
  if (error instanceof ApiError) return { ok: false, error: error.message };
  console.error(error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function resendEmailAction(id: string): Promise<OrderActionResult> {
  try {
    const result = await orderCall(id, "resend");
    return result?.emailSent
      ? { ok: true, message: "Email sent" }
      : { ok: false, error: "Email isn't set up yet. Send the link on WhatsApp instead." };
  } catch (error) {
    return failure(error);
  }
}

export async function revokeAccessAction(id: string): Promise<OrderActionResult> {
  try {
    await orderCall(id, "revoke");
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: true };
}

export async function restoreAccessAction(id: string): Promise<OrderActionResult> {
  try {
    await orderCall(id, "restore");
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: true };
}
