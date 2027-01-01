import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { apiFetch, ApiError, type CourseModule, type OwnLessonTitle, type ProductDetail, type Teaching } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The course and everything in it, for its owner. The bar, the outline and the page beside it all ask for this. */
export const getStudio = cache(async (id: string) => {
  await getCurrentUser();
  if (!UUID.test(id)) notFound();
  try {
    const [{ product }, contents] = await Promise.all([
      apiFetch<{ product: ProductDetail }>(`/products/${id}`),
      apiFetch<{ modules: CourseModule[]; lessons: OwnLessonTitle[]; students: number; teaching: Teaching }>(`/products/${id}/lessons`),
    ]);
    return { course: product, ...contents };
  } catch (error) {
    // Not theirs, or not a course
    if (error instanceof ApiError && (error.status === 404 || error.code === "not_a_course")) notFound();
    throw error;
  }
});
