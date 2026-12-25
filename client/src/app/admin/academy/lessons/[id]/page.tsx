import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { adminFetch, type AdminLesson } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { PageTitle, Skeleton } from "../../../parts";
import { DeleteButton, LessonForm } from "../../forms";

export const metadata: Metadata = { title: "Edit lesson" };

export default function EditLesson({ params, searchParams }: PageProps<"/admin/academy/lessons/[id]">) {
  return (
    <>
      <Link href="/admin/academy" className="text-sm font-semibold text-accent hover:text-accent-dark">← Academy</Link>
      <div className="mt-4"><PageTitle>Edit lesson</PageTitle></div>
      <Suspense fallback={<Skeleton h="h-96" />}>
        <Editor params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Editor({ params, searchParams }: PageProps<"/admin/academy/lessons/[id]">) {
  await getCurrentUser();
  const { id } = await params;
  const { saved } = await searchParams;
  const { lesson } = await adminFetch<{ lesson: AdminLesson }>(`/academy/lessons/${encodeURIComponent(id)}`);
  return (
    <div className="space-y-8">
      {saved === "1" && <p role="status" className="rounded-xl bg-forest/10 p-3 text-sm text-forest">Lesson added. <Link href={`/admin/academy/lessons/new?course=${lesson.courseId}`} className="font-semibold underline">Add another</Link></p>}
      <LessonForm courseId={lesson.courseId} lesson={lesson} />
      <DeleteButton kind="lessons" id={lesson.id} warning="Delete this lesson for good? Unpublishing hides it instead." />
    </div>
  );
}
