"use server";

import type { Choices } from "@/components/community/email-choices";
import { apiRaw } from "@/lib/api";

/** No sign-in: the long secret in the link says whose emails these are */
export async function saveEmailsAction(token: string, choices: Choices): Promise<boolean> {
  const res = await apiRaw(`/unsubscribe/${encodeURIComponent(token)}`, { method: "PUT", body: JSON.stringify(choices) }).catch(() => null);
  return res?.ok ?? false;
}
