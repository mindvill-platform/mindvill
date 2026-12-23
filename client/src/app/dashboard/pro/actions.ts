"use server";

import { redirect } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export type GoProState = { error?: string };

export async function goProAction(prices: { month: number | null; year: number | null }, _prev: GoProState, formData: FormData): Promise<GoProState> {
  await getCurrentUser();
  const period = formData.get("period") === "year" ? "year" : "month";
  let payUrl: string;
  try {
    ({ payUrl } = await apiFetch<{ payUrl: string }>("/pro/checkout", { method: "POST", body: JSON.stringify({ period, price: prices[period] }) }));
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    console.error(error);
    return { error: "We couldn't start the payment. Please try again." };
  }
  redirect(payUrl);
}
