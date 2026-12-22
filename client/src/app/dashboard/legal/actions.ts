"use server";

import { refresh } from "next/cache";
import { apiFetch, ApiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { clientIpHeader } from "@/lib/client-ip";
import { LEGAL_VERSIONS, SIGNUP_DOCUMENTS } from "@/lib/legal";

export type AcceptState = { error?: string };

export async function acceptTermsAction(_prev: AcceptState, formData: FormData): Promise<AcceptState> {
  await getCurrentUser();
  if (formData.get("accept") !== "on") return { error: "Tick the box to accept and continue." };
  try {
    await apiFetch("/legal/accept", {
      method: "POST",
      headers: await clientIpHeader(),
      body: JSON.stringify({ documents: SIGNUP_DOCUMENTS.map((document) => ({ document, version: LEGAL_VERSIONS[document] })) }),
    });
  } catch (error) {
    return { error: error instanceof ApiError ? error.message : "Something went wrong. Please try again." };
  }
  refresh();
  return {};
}
