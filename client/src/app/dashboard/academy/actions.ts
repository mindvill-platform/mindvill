"use server";

import { redirect } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

const inAcademy = (path: string) => (/^\/dashboard\/academy(\/|$)/.test(path) ? path : "/dashboard/academy");

/** "Done": records it, then opens the next lesson (or the course after the last one). */
export async function finishLessonAction(lessonId: string, next: string) {
  await getCurrentUser();
  await apiFetch(`/academy/lessons/${encodeURIComponent(lessonId)}/done`, { method: "PUT", body: JSON.stringify({ done: true }) });
  redirect(inAcademy(next));
}

/** They've seen the welcome, so it won't show again. Opens the course they picked, or the whole Academy. */
export async function startAction(path: string) {
  await getCurrentUser();
  await apiFetch("/academy/welcomed", { method: "PUT" });
  redirect(inAcademy(path));
}
