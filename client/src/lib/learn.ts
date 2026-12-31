import "server-only";
import { cache } from "react";
import { apiFetch, ApiError, type AcademyLesson, type LessonFile } from "./api";
import type { Verdict, Ways } from "./course-access";
import type { StudentLesson } from "./delivery";

// A creator's course, opened with an account. Someone who bought it uses the link from their purchase instead (token).
export type LearnCourse = {
  course: { id: string; title: string; slug: string; description: string | null; coverImageUrl: string | null; price: number };
  store: { name: string; slug: string };
  mine: boolean; listed: boolean; token: string | null;
  verdict: Verdict; ways: Ways; lessons: StudentLesson[]; files: LessonFile[];
};
export type LearnLesson = {
  store: { name: string; slug: string }; product: { id: string; title: string }; lesson: AcademyLesson & { files: LessonFile[] }; lessons: StudentLesson[]; token: string | null;
};

const load = async <T>(path: string): Promise<T | null> => {
  try {
    return await apiFetch<T>(`/learn/${path}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
};

/** Null if there's no such course, or it's hidden from this person */
export const getLearnCourse = cache((id: string) => load<LearnCourse>(encodeURIComponent(id)));

/** "locked": they can't open the course */
export const getLearnLesson = cache(async (id: string, lesson: string): Promise<LearnLesson | null | "locked"> => {
  try {
    return await load<LearnLesson>(`${encodeURIComponent(id)}/lessons/${encodeURIComponent(lesson)}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) return "locked";
    throw error;
  }
});

export const learnPath = (course: string) => `/learn/${course}`;
export const learnLessonPath = (course: string, lesson: string) => `/learn/${course}/${lesson}`;
/** Where a student carries on: their purchase if they bought it, otherwise the course itself */
export const studyPath = (course: string, token: string | null | undefined) => (token ? `/download/${token}` : learnPath(course));
