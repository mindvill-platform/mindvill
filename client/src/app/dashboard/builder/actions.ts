"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { apiFetch, ApiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export type StartState = { error?: string; text?: string };
type Failed = { ok: false; error: string; code?: string };

const chat = z.uuid();
const failed = (error: unknown): Failed => {
  if (error instanceof ApiError) return { ok: false, error: error.message, code: error.code };
  console.error(error);
  return { ok: false, error: "Something went wrong. Please try again." };
};

export async function startChatAction(_prev: StartState, formData: FormData): Promise<StartState> {
  await getCurrentUser();
  const text = String(formData.get("text") ?? "");
  if (!text.trim()) return { error: "Say what you'd like to make, or ask for ideas.", text };
  let id: string;
  try {
    ({ id } = await apiFetch<{ id: string }>("/builder/chats", { method: "POST", body: JSON.stringify({ text }) }));
  } catch (error) {
    if (error instanceof ApiError && error.fieldErrors.text) return { error: error.fieldErrors.text[0], text };
    return { error: failed(error).error, text };
  }
  redirect(`/dashboard/builder/${id}`);
}

export async function deleteChatAction(id: string): Promise<{ ok: true } | Failed> {
  await getCurrentUser();
  try {
    await apiFetch(`/builder/chats/${chat.parse(id)}`, { method: "DELETE" });
  } catch (error) {
    return failed(error);
  }
  refresh();
  return { ok: true };
}

/** Puts the product in the store as a draft, or replaces the PDF in the one made before */
export async function putInStoreAction(id: string): Promise<{ ok: true; productId: string; created: boolean } | Failed> {
  await getCurrentUser();
  try {
    return { ok: true, ...(await apiFetch<{ productId: string; created: boolean }>(`/builder/chats/${chat.parse(id)}/product`, { method: "POST" })) };
  } catch (error) {
    return failed(error);
  }
}
