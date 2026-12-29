"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { LessonFormState } from "@/components/academy/lesson-form";
import { apiFetch, ApiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

const base = (productId: string) => `/products/${z.uuid().parse(productId)}/lessons`;
const one = (productId: string, lessonId: string) => `${base(productId)}/${z.uuid().parse(lessonId)}`;

function reason(error: unknown) {
  if (error instanceof ApiError) return error.message;
  console.error(error);
  return "Something went wrong. Please try again.";
}

/** lessonId null: a new one */
export async function saveCourseLessonAction(productId: string, lessonId: string | null, prev: LessonFormState, form: FormData): Promise<LessonFormState> {
  await getCurrentUser();
  const values = Object.fromEntries(["title", "chapter", "video", "body", "quiz", "published", "freePreview"].map((k) => [k, String(form.get(k) ?? "")]));
  const body = JSON.stringify({ ...values, published: values.published === "1", freePreview: values.freePreview === "1" });
  let created: string | null = null;
  try {
    if (lessonId) await apiFetch(one(productId, lessonId), { method: "PUT", body });
    else created = (await apiFetch<{ lesson: { id: string } }>(base(productId), { method: "POST", body })).lesson.id;
  } catch (error) {
    const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
    return { error: Object.keys(fieldErrors).length ? "Fix the points below, then save again." : reason(error), fieldErrors, values };
  }
  if (created) redirect(`/dashboard/products/${productId}/lessons/${created}?saved=1`);
  refresh();
  return { ok: (prev.ok ?? 0) + 1, values };
}

export async function moveLessonAction(productId: string, lessonId: string, direction: "up" | "down") {
  await getCurrentUser();
  await apiFetch(`${one(productId, lessonId)}/move`, { method: "POST", body: JSON.stringify({ direction }) });
  refresh();
}

export async function deleteLessonAction(productId: string, lessonId: string): Promise<{ error?: string }> {
  await getCurrentUser();
  try {
    await apiFetch(one(productId, lessonId), { method: "DELETE" });
  } catch (error) {
    return { error: reason(error) };
  }
  redirect(`/dashboard/products/${productId}`);
}
