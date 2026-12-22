"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { apiFetch, ApiError, type TicketDetail } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export type NewTicketState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: { topic: string; subject: string; body: string; orderId: string };
};

export async function createTicketAction(_prev: NewTicketState, formData: FormData): Promise<NewTicketState> {
  await getCurrentUser();
  const values = {
    topic: String(formData.get("topic") ?? ""),
    subject: String(formData.get("subject") ?? ""),
    body: String(formData.get("body") ?? ""),
    orderId: String(formData.get("orderId") ?? ""),
  };
  let id: string;
  try {
    const { ticket } = await apiFetch<{ ticket: { id: string } }>("/support", {
      method: "POST",
      body: JSON.stringify({ ...values, orderId: values.orderId || null }),
    });
    id = ticket.id;
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.code === "validation_error") return { fieldErrors: error.fieldErrors, values };
      return { error: error.message, values };
    }
    console.error(error);
    return { error: "Something went wrong. Please try again.", values };
  }
  redirect(`/dashboard/support/${id}?new=1`);
}

export type ReplyState = { error?: string; sent?: number };

const ticketId = z.uuid();

export async function replyAction(id: string, prev: ReplyState, formData: FormData): Promise<ReplyState> {
  await getCurrentUser();
  const body = String(formData.get("body") ?? "");
  try {
    await apiFetch<TicketDetail>(`/support/${ticketId.parse(id)}/messages`, { method: "POST", body: JSON.stringify({ body }) });
  } catch (error) {
    if (error instanceof ApiError) return { error: Object.values(error.fieldErrors)[0]?.[0] ?? error.message };
    console.error(error);
    return { error: "Something went wrong. Please try again." };
  }
  refresh();
  return { sent: (prev.sent ?? 0) + 1 };
}

export async function resolveAction(id: string) {
  await getCurrentUser();
  await apiFetch(`/support/${ticketId.parse(id)}/resolve`, { method: "POST" });
  refresh();
}

export async function rateAction(id: string, rating: number) {
  await getCurrentUser();
  await apiFetch(`/support/${ticketId.parse(id)}/rating`, { method: "POST", body: JSON.stringify({ rating }) });
  refresh();
}
