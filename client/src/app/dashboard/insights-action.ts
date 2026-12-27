"use server";

import { z } from "zod";
import { apiFetch, ApiError, type Insights } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

const query = z.object({ range: z.enum(["7d", "30d", "90d", "12m"]), source: z.enum(["all", "online", "manual"]) });

export async function loadInsights(input: { range: string; source: string }): Promise<Insights | null> {
  await getCurrentUser();
  const parsed = query.safeParse(input);
  if (!parsed.success) return null;
  try {
    return (await apiFetch<{ insights: Insights }>(`/wallet/insights?${new URLSearchParams(parsed.data)}`)).insights;
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    console.error("[insights] Couldn't load the sales figures:", error);
    return null;
  }
}
