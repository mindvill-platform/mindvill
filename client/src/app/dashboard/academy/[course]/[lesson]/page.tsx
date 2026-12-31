import { PageWorking } from "@/components/ui/working";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LessonPage as LessonView } from "@/components/academy/lesson-page";
import { apiFetch, ApiError, type AcademyLesson } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getAcademy, lessonPath } from "@/lib/data";
import { finishLessonAction } from "../../actions";

export const metadata: Metadata = { title: "Lesson" };

export default function LessonPage({ params }: PageProps<"/dashboard/academy/[course]/[lesson]">) {
  return (
    <Suspense fallback={<PageWorking className="h-96" />}>
      <Lesson params={params} />
    </Suspense>
  );
}

async function Lesson({ params }: Pick<PageProps<"/dashboard/academy/[course]/[lesson]">, "params">) {
  await getCurrentUser();
  const { course: courseSlug, lesson: lessonSlug } = await params;
  const [{ courses }, lesson] = await Promise.all([
    getAcademy(),
    apiFetch<{ lesson: AcademyLesson }>(`/academy/${encodeURIComponent(courseSlug)}/${encodeURIComponent(lessonSlug)}`).then(
      (r) => r.lesson,
      (error) => {
        if (error instanceof ApiError && error.code === "pro_required") return "locked" as const;
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      },
    ),
  ]);
  if (lesson === "locked") redirect("/dashboard/academy");
  const course = courses.find((c) => c.slug === courseSlug);
  if (!lesson || !course?.lessons.some((l) => l.slug === lessonSlug)) notFound();

  return (
    <LessonView
      courseTitle={course.title}
      crumb={<><Link href="/dashboard/academy" className="font-semibold text-accent">Academy</Link> · {course.title}</>}
      lesson={lesson}
      lessons={course.lessons.map((l) => ({ ...l, key: l.slug, href: lessonPath(course.slug, l.slug) }))}
      current={lessonSlug}
      finish={(next) => finishLessonAction.bind(null, lesson.id, next ?? "/dashboard/academy")}
    />
  );
}
