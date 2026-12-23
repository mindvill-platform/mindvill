"use server";

import { refresh } from "next/cache";
import { apiFetch, ApiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export type RowResult = { row: number; status: "ok" | "skip" | "error"; message?: string; label: string };
export type ImportResult = {
  dryRun: boolean;
  rows: RowResult[];
  summary: { ok: number; skip: number; error: number };
  emailsSent?: number;
  coversMissing?: number;
};

type Common = { fileName: string; source: string | null; dryRun: boolean };
export type ImportPayload =
  | (Common & { kind: "products"; rows: { title?: string; description?: string; price?: string; currency?: string; coverImageUrl?: string }[] })
  | (Common & { kind: "customers"; sendEmail: boolean; rows: { email?: string; name?: string; productId?: string | null; purchasedAt?: string }[] });

/** Checks (dryRun) or saves an import. The server checks every row either way. */
export async function runImportAction(payload: ImportPayload): Promise<{ result?: ImportResult; error?: string }> {
  await getCurrentUser();
  const { kind, ...body } = payload;
  if (kind !== "products" && kind !== "customers") return { error: "Unknown import" };
  try {
    const result = await apiFetch<ImportResult>(`/imports/${kind}`, { method: "POST", body: JSON.stringify(body) });
    if (!payload.dryRun) refresh();
    return { result };
  } catch (error) {
    if (error instanceof ApiError) return { error: Object.values(error.fieldErrors)[0]?.[0] ?? error.message };
    console.error(error);
    return { error: "Something went wrong. Please try again." };
  }
}
