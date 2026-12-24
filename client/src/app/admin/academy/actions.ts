"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { apiFetch, ApiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export type FormState = { ok?: number; error?: string; fieldErrors?: Record<string, string[]>; values?: Record<string, string> };

const uuid = (id: string) => z.uuid().parse(id);
const text = (f: FormData, name: string) => String(f.get(name) ?? "");

function failed(error: unknown, values?: Record<string, string>): FormState {
  if (error instanceof ApiError) {
    const has = Object.keys(error.fieldErrors).length > 0;
    return { error: has ? "Fix the points below, then save again." : error.message, fieldErrors: error.fieldErrors, values };
  }
  console.error(error);
  return { error: "Something went wrong. Please try again.", values };
}

export async function saveCourseAction(id: string | null, prev: FormState, form: FormData): Promise<FormState> {
  await getCurrentUser();
  const values = { title: text(form, "title"), subject: text(form, "subject"), summary: text(form, "summary"), published: text(form, "published") };
  const body = JSON.stringify({ ...values, published: values.published === "1" });
  try {
    if (id) await apiFetch(`/admin/academy/courses/${uuid(id)}`, { method: "PUT", body });
    else await apiFetch("/admin/academy/courses", { method: "POST", body });
  } catch (error) {
    return failed(error, values);
  }
  refresh();
  return { ok: (prev.ok ?? 0) + 1 };
}

export async function saveLessonAction(ids: { lessonId: string } | { courseId: string }, prev: FormState, form: FormData): Promise<FormState> {
  await getCurrentUser();
  const values = Object.fromEntries(["title", "chapter", "video", "body", "quiz", "published"].map((k) => [k, text(form, k)]));
  const body = JSON.stringify({ ...values, published: values.published === "1" });
  let created: string | null = null;
  try {
    if ("lessonId" in ids) await apiFetch(`/admin/academy/lessons/${uuid(ids.lessonId)}`, { method: "PUT", body });
    else created = (await apiFetch<{ lesson: { id: string } }>(`/admin/academy/courses/${uuid(ids.courseId)}/lessons`, { method: "POST", body })).lesson.id;
  } catch (error) {
    return failed(error, values);
  }
  if (created) redirect(`/admin/academy/lessons/${created}?saved=1`);
  refresh();
  return { ok: (prev.ok ?? 0) + 1, values };
}

export async function moveAction(kind: "courses" | "lessons", id: string, direction: "up" | "down") {
  await getCurrentUser();
  await apiFetch(`/admin/academy/${kind}/${uuid(id)}/move`, { method: "POST", body: JSON.stringify({ direction }) });
  refresh();
}

export async function deleteAction(kind: "courses" | "lessons", id: string): Promise<{ error?: string }> {
  await getCurrentUser();
  try {
    await apiFetch(`/admin/academy/${kind}/${uuid(id)}`, { method: "DELETE" });
  } catch (error) {
    return { error: failed(error).error };
  }
  if (kind === "lessons") redirect("/admin/academy");
  refresh();
  return {};
}
