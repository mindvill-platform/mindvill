import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonContent } from "@/components/academy/lesson-page";
import { LessonVideo } from "@/components/academy/video";
import { PageWorking } from "@/components/ui/working";
import { apiFetch, ApiError, type OwnLesson, type Teaching } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { CourseNotice } from "../../../course-notice";
import { DeleteLesson, LessonEditor } from "../lesson-editor";

export const metadata: Metadata = { title: "Lesson" };

type Props = PageProps<"/dashboard/products/[productId]/lessons/[lessonId]">;

export default function LessonPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<PageWorking className="h-96" />}>
      <Lesson params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Lesson({ params, searchParams }: Props) {
  await getCurrentUser();
  const { productId, lessonId } = await params;
  const { saved } = await searchParams;
  const back = `/dashboard/products/${encodeURIComponent(productId)}`;
  const found = await apiFetch<{ lesson: OwnLesson; teaching: Teaching }>(`/products/${encodeURIComponent(productId)}/lessons/${encodeURIComponent(lessonId)}`).catch((error) => {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  });
  if (!found) notFound();
  const { lesson, teaching } = found;

  return (
    <div className="space-y-6">
      <div>
        <Link href={back} className="text-sm text-neutral-500 hover:text-neutral-800">← All lessons</Link>
        <h1 className="font-display mt-3 text-[2rem] font-medium leading-tight [overflow-wrap:anywhere]">{teaching.allowed ? "Edit lesson" : lesson.title}</h1>
      </div>
      <CourseNotice />
      {!teaching.allowed ? (
        // Pro has ended: they can still see everything they made
        <article className="max-w-3xl space-y-7"><LessonContent lesson={{ ...lesson, quiz: lesson.questions }} /></article>
      ) : (
        <>
          {saved === "1" && (
            <p role="status" className="rounded-xl bg-leaf/10 p-3 text-sm text-leaf">
              Lesson added. <Link href={`${back}/lessons/new`} className="font-semibold underline">Add another</Link>
            </p>
          )}
          {lesson.videoUrl && (
            <section className="max-w-md">
              <h2 className="mb-2 text-sm font-semibold">Your video</h2>
              <LessonVideo key={lesson.videoUrl} url={lesson.videoUrl} title={lesson.title} />
            </section>
          )}
          <LessonEditor productId={productId} lesson={lesson} />
          <DeleteLesson productId={productId} lessonId={lesson.id} />
        </>
      )}
    </div>
  );
}
