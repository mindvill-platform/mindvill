"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { attempt, type Failed, type Result } from "@/lib/act";
import { apiFetch, type ProductDetail } from "@/lib/api";
import type { CourseAccess } from "@/lib/course-access";
import { nairaToKobo } from "@/lib/money";

const uuid = z.uuid();
const base = (course: string, path = "") => `/products/${uuid.parse(course)}${path}`;
const send = <T,>(path: string, method: string, body?: object) => apiFetch<T>(path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
const wrong = (field: string, message: string): Failed => ({ ok: false, error: message, code: "validation_error", fields: { [field]: [message] } });

/** What the "Who can open it" choice sends. The price is as typed, in naira. */
export type Rules = { access: CourseAccess; price: string; level: number | null; days: number | null; productId: string | null };

function rulesBody({ access, price, level, days, productId }: Rules) {
  const kobo = access === "purchase" ? nairaToKobo(price) : 0;
  if (kobo === null || (access === "purchase" && kobo === 0)) return null;
  return { price: kobo, courseAccess: access, courseLevel: access === "level" ? level : null, courseDays: access === "time" ? days : null, courseProductId: access === "product" ? productId : null };
}

export async function createCourseAction(details: { title: string; description: string }, rules: Rules): Promise<Result<{ id: string }>> {
  const body = rulesBody(rules);
  if (!body) return wrong("price", "Enter a price in naira, such as 15000");
  return attempt(async () => ({ id: (await send<{ product: ProductDetail }>("/products", "POST", { kind: "course", ...details, ...body })).product.id }), { quiet: true });
}

export const saveDetailsAction = async (course: string, details: { title: string; description: string }) => attempt(() => send(base(course), "PATCH", details));

export async function saveRulesAction(course: string, rules: Rules): Promise<Result> {
  const body = rulesBody(rules);
  if (!body) return wrong("price", "Enter a price in naira, such as 15000");
  return attempt(() => send(base(course), "PATCH", body));
}

export const setCourseStatusAction = async (course: string, status: "draft" | "published") => attempt(() => send(base(course), "PATCH", { status }));

export async function deleteCourseAction(course: string): Promise<Result> {
  const done = await attempt(() => send(base(course), "DELETE"), { quiet: true });
  if (done.ok) redirect("/dashboard/courses");
  return done;
}

// ---------- Modules, chapters and pages ----------
export type Chapter = { moduleId: string | null; chapter: string };
type Direction = "up" | "down";

export const addModuleAction = async (course: string, title: string) => attempt(() => send(base(course, "/modules"), "POST", { title }));
export const renameModuleAction = async (course: string, id: string, title: string) => attempt(() => send(base(course, `/modules/${uuid.parse(id)}`), "PATCH", { title }));
export const moveModuleAction = async (course: string, id: string, direction: Direction) => attempt(() => send(base(course, `/modules/${uuid.parse(id)}/move`), "POST", { direction }));
export const deleteModuleAction = async (course: string, id: string) => attempt(() => send(base(course, `/modules/${uuid.parse(id)}`), "DELETE"));

/** title null: the chapter goes and its pages stay */
export const renameChapterAction = async (course: string, chapter: Chapter, title: string | null) => attempt(() => send(base(course, "/chapters"), "PUT", { ...chapter, title }));
export const moveChapterAction = async (course: string, chapter: Chapter, direction: Direction) => attempt(() => send(base(course, "/chapters/move"), "POST", { ...chapter, direction }));

/** A new page starts empty and hidden from students, so it can be written in peace */
export const addPageAction = async (course: string, title: string, place: { moduleId: string | null; chapter: string | null }) =>
  attempt(async () => ({ id: (await send<{ lesson: { id: string } }>(base(course, "/lessons"), "POST", { title, ...place, body: "", video: null, quiz: "", published: false, freePreview: false })).lesson.id }));

export type PageInput = { title: string; chapter: string | null; moduleId: string | null; video: string; body: string; quiz: string; published: boolean; freePreview: boolean };
export const savePageAction = async (course: string, page: string, input: PageInput) => attempt(() => send(base(course, `/lessons/${uuid.parse(page)}`), "PUT", input));
export const movePageAction = async (course: string, page: string, direction: Direction) => attempt(() => send(base(course, `/lessons/${uuid.parse(page)}/move`), "POST", { direction }));

export async function deletePageAction(course: string, page: string, leave: boolean): Promise<Result> {
  const done = await attempt(() => send(base(course, `/lessons/${uuid.parse(page)}`), "DELETE"), { quiet: leave });
  if (done.ok && leave) redirect(`/dashboard/courses/${course}`);
  return done;
}
