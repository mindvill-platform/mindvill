"use server";

import { refresh } from "next/cache";
import { apiFetch, ApiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

type Details = { bankCode: string; accountNumber: string };

function message(error: unknown) {
  if (error instanceof ApiError) return Object.values(error.fieldErrors)[0]?.[0] ?? error.message;
  console.error(error);
  return "Something went wrong. Please try again.";
}

export async function lookupBankAction(details: Details): Promise<{ accountName?: string; error?: string }> {
  await getCurrentUser();
  try {
    return { accountName: (await apiFetch<{ accountName: string }>("/wallet/bank/lookup", { method: "POST", body: JSON.stringify(details) })).accountName };
  } catch (error) {
    return { error: message(error) };
  }
}

export async function saveBankAction(details: Details & { accountName: string }): Promise<{ error?: string }> {
  await getCurrentUser();
  try {
    await apiFetch("/wallet/bank", { method: "PUT", body: JSON.stringify(details) });
  } catch (error) {
    return { error: message(error) };
  }
  refresh();
  return {};
}
