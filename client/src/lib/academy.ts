import "server-only";
import { cacheLife } from "next/cache";
import type { AcademyLesson, CourseOutline, CreatorCourse } from "./api";

// The Academy for people without an account: what's in it, and the first lesson of each course.

async function load<T>(path: string): Promise<T | null> {
  const base = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  const res = await fetch(`${base}/public/academy${path}`, { signal: AbortSignal.timeout(5000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`status ${res.status}`);
  return (await res.json()) as T;
}

/** The Academy's own courses and Pro creators' courses. Null if they can't be loaded. Kept for a minute, so a busy day doesn't reach the database. */
export async function getPublicAcademy(): Promise<{ courses: CourseOutline[]; creators: CreatorCourse[] } | null> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });
  try {
    return await load<{ courses: CourseOutline[]; creators: CreatorCourse[] }>("");
  } catch (error) {
    console.error("[academy] Couldn't load the courses:", error);
    return null;
  }
}

/** Just our own courses */
export const getPublicCourses = async () => (await getPublicAcademy())?.courses ?? null;

/** A course's first lesson. Null for any other lesson: those need an account. */
export async function getFreeLesson(course: string, lesson: string): Promise<AcademyLesson | null> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });
  try {
    return (await load<{ lesson: AcademyLesson }>(`/${encodeURIComponent(course)}/${encodeURIComponent(lesson)}`))?.lesson ?? null;
  } catch (error) {
    console.error("[academy] Couldn't load a lesson:", error);
    return null;
  }
}

export const publicCoursePath = (course: string) => `/academy/${course}`;
export const publicLessonPath = (course: string, lesson: string) => `/academy/${course}/${lesson}`;
/** Opens the same page inside the dashboard once they've signed up or logged in */
export const thenOpen = (page: "/signup" | "/login", path = "/academy") => `${page}?next=${encodeURIComponent(`/dashboard${path}`)}`;
