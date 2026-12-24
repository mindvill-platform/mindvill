"use server";

import { redirect } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

/** "Done": records it, then opens the next lesson (or the course list after the last one). */
export async function finishLessonAction(lessonId: string, next: string) {
  await getCurrentUser();
  await apiFetch(`/academy/lessons/${encodeURIComponent(lessonId)}/done`, { method: "PUT", body: JSON.stringify({ done: true }) });
  redirect(next.startsWith("/dashboard/academy") ? next : "/dashboard/academy");
}
