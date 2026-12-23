"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { apiFetch, ApiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { nairaToKobo } from "@/lib/money";

export type AdminActionResult = { ok: true } | { ok: false; error: string };

const ACTIONS = {
  "store.hold": (id: string) => `/admin/stores/${id}/hold`,
  "store.release": (id: string) => `/admin/stores/${id}/release`,
  "pro.end": (id: string) => `/admin/stores/${id}/pro/end`,
  "product.block": (id: string) => `/admin/products/${id}/block`,
  "product.unblock": (id: string) => `/admin/products/${id}/unblock`,
  "order.hold": (id: string) => `/admin/orders/${id}/hold`,
  "order.release": (id: string) => `/admin/orders/${id}/release`,
  "report.dismiss": (id: string) => `/admin/reports/${id}/dismiss`,
  "report.action": (id: string) => `/admin/reports/${id}/take-down`,
} as const;
export type AdminAction = keyof typeof ACTIONS;

const input = z.object({
  action: z.enum(Object.keys(ACTIONS) as [AdminAction, ...AdminAction[]]),
  id: z.uuid(),
  reason: z.string().trim().min(5, "Say why in a few words (at least 5 characters)").max(500, "Use 500 characters or fewer"),
});

function failure(error: unknown): AdminActionResult {
  if (error instanceof ApiError) {
    const first = Object.values(error.fieldErrors)[0]?.[0];
    return { ok: false, error: first ?? error.message };
  }
  console.error(error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

/** Hold, release, take down or restore. The server checks the admin role and records the reason. */
export async function runAdminAction(action: AdminAction, id: string, reason: string): Promise<AdminActionResult> {
  await getCurrentUser();
  const parsed = input.safeParse({ action, id, reason });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid request" };
  try {
    await apiFetch(ACTIONS[parsed.data.action](parsed.data.id), {
      method: "POST",
      body: JSON.stringify({ reason: parsed.data.reason }),
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: true };
}

/** values: what was typed, so a rejected form keeps it instead of resetting */
export type SettingState = { ok?: boolean; error?: string; values?: { value: string; reason: string } };

export async function updateSettingAction(_prev: SettingState, formData: FormData): Promise<SettingState> {
  await getCurrentUser();
  const key = String(formData.get("key") ?? "");
  const kind = String(formData.get("kind") ?? "");
  const raw = String(formData.get("value") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();

  const values = { value: raw, reason };

  let value: number | string;
  if (kind === "choice") value = raw;
  else if (kind === "naira") {
    const kobo = nairaToKobo(raw === "" ? "0" : raw);
    if (kobo === null) return { error: "Enter an amount like 5,000", values };
    value = kobo;
  } else {
    const n = Number(raw.replace(/,/g, ""));
    if (raw === "" || !Number.isFinite(n)) return { error: "Enter a number", values };
    value = n;
  }
  if (reason.length < 5) return { error: "Say why you're changing it (at least 5 characters)", values };

  try {
    await apiFetch(`/admin/settings/${encodeURIComponent(key)}`, { method: "PUT", body: JSON.stringify({ value, reason }) });
  } catch (error) {
    const result = failure(error);
    return { error: result.ok ? undefined : result.error, values };
  }
  refresh();
  return { ok: true };
}

export type SupportReplyState = { error?: string; sent?: number; emailSent?: boolean };

const replyStatus = z.enum(["in_progress", "awaiting_creator", "resolved"]);

export async function supportReplyAction(id: string, prev: SupportReplyState, formData: FormData): Promise<SupportReplyState> {
  await getCurrentUser();
  const body = String(formData.get("body") ?? "");
  const status = replyStatus.safeParse(formData.get("status"));
  try {
    const result = await apiFetch<{ emailSent: boolean }>(`/admin/tickets/${z.uuid().parse(id)}/messages`, {
      method: "POST",
      body: JSON.stringify({ body, status: status.success ? status.data : "awaiting_creator" }),
    });
    refresh();
    return { sent: (prev.sent ?? 0) + 1, emailSent: result.emailSent };
  } catch (error) {
    const result = failure(error);
    return { error: result.ok ? undefined : result.error };
  }
}

export async function ticketStatusAction(id: string, status: "open" | "in_progress" | "awaiting_creator" | "resolved"): Promise<AdminActionResult> {
  await getCurrentUser();
  try {
    await apiFetch(`/admin/tickets/${z.uuid().parse(id)}/status`, { method: "POST", body: JSON.stringify({ status }) });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: true };
}

export type GiveProState = { ok?: boolean; error?: string; values?: { days: string; reason: string } };

/** Gives a store's owner free Pro days. */
export async function giveProAction(storeId: string, _prev: GiveProState, formData: FormData): Promise<GiveProState> {
  await getCurrentUser();
  const values = { days: String(formData.get("days") ?? "").trim(), reason: String(formData.get("reason") ?? "").trim() };
  if (!/^\d{1,3}$/.test(values.days)) return { error: "Enter a number of days", values };
  try {
    await apiFetch(`/admin/stores/${z.uuid().parse(storeId)}/pro`, { method: "POST", body: JSON.stringify({ days: Number(values.days), reason: values.reason }) });
  } catch (error) {
    const result = failure(error);
    return { error: result.ok ? undefined : result.error, values };
  }
  refresh();
  return { ok: true };
}

export type FeeWaiverState = { ok?: boolean; error?: string };

/** Sets or ends a store's launch fee waiver. The date is the last day with no fee, in Lagos time. */
export async function setFeeWaiverAction(_prev: FeeWaiverState, formData: FormData): Promise<FeeWaiverState> {
  await getCurrentUser();
  const storeId = String(formData.get("storeId") ?? "");
  const end = formData.get("intent") === "end";
  const day = String(formData.get("until") ?? "").trim();
  const limitRaw = String(formData.get("limit") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  if (!z.uuid().safeParse(storeId).success) return { error: "Store not found" };
  if (reason.length < 5) return { error: "Say why (at least 5 characters)" };
  let until: string | null = null;
  let limit: number | null = null;
  if (!end) {
    if (day && !/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Choose a date" };
    until = day ? `${day}T23:59:59+01:00` : null;
    if (limitRaw) {
      limit = nairaToKobo(limitRaw);
      if (limit === null || limit === 0) return { error: "Enter an amount like 100,000" };
    }
    if (!until && limit === null) return { error: "Set an end date, a sales amount, or both" };
  }
  try {
    await apiFetch(`/admin/stores/${storeId}/fee-waiver`, { method: "PUT", body: JSON.stringify({ until, limit, reason }) });
  } catch (error) {
    const result = failure(error);
    return { error: result.ok ? undefined : result.error };
  }
  refresh();
  return { ok: true };
}
