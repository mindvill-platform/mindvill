import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminFetch, type AdminCourse } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { PageTitle, Skeleton } from "../../../parts";
import { LessonForm } from "../../forms";

export const metadata: Metadata = { title: "Add a lesson" };

export default function NewLesson({ searchParams }: PageProps<"/admin/academy/lessons/new">) {
  return (
    <>
      <Link href="/admin/academy" className="text-sm font-semibold text-accent hover:text-accent-dark">← Academy</Link>
      <Suspense fallback={<Skeleton h="h-96" />}>
        <Editor searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Editor({ searchParams }: Pick<PageProps<"/admin/academy/lessons/new">, "searchParams">) {
  await getCurrentUser();
  const { course: id } = await searchParams;
  const { courses } = await adminFetch<{ courses: AdminCourse[] }>("/academy");
  const course = courses.find((c) => c.id === id);
  if (!course) notFound();
  return (
    <div className="mt-4">
      <PageTitle sub={`In ${course.title}`}>Add a lesson</PageTitle>
      <LessonForm courseId={course.id} lesson={null} />
    </div>
  );
}
