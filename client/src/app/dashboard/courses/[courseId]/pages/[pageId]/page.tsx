import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonContent } from "@/components/academy/lesson-page";
import { PageWorking } from "@/components/ui/working";
import { apiFetch, ApiError, type OwnLesson } from "@/lib/api";
import { card } from "@/lib/looks";
import { CourseNotice } from "../../../../products/course-notice";
import { FilesUploader } from "../../../../products/[productId]/files-uploader";
import { getStudio } from "../../load";
import { PageEditor } from "./page-editor";

export const metadata: Metadata = { title: "Course page" };

type Props = PageProps<"/dashboard/courses/[courseId]/pages/[pageId]">;

export default function EditPagePage({ params }: Props) {
  return (
    <Suspense fallback={<PageWorking className="h-96" />}>
      <EditPage params={params} />
    </Suspense>
  );
}

async function EditPage({ params }: Pick<Props, "params">) {
  const { courseId, pageId } = await params;
  const { course, modules, lessons, teaching } = await getStudio(courseId);
  const page = await apiFetch<{ lesson: OwnLesson }>(`/products/${courseId}/lessons/${encodeURIComponent(pageId)}`).then(
    (r) => r.lesson,
    (error) => {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    },
  );
  if (!page) notFound();
  const files = (
    <section className={`${card} p-5 sm:p-6`}>
      <h2 className="text-lg font-semibold">Files on this page</h2>
      <p className="mb-4 mt-1 text-sm text-dust">Students download these from the page, such as a checklist or a template.</p>
      <FilesUploader productId={course.id} lessonId={page.id} files={page.files} maxMb={course.limits.maxFileMb} readers="Students" readOnly={!teaching.allowed} />
    </section>
  );
  return (
    <div className="space-y-6">
      <Link href={`/dashboard/courses/${course.id}`} className="text-sm font-semibold text-accent lg:hidden">← All pages</Link>
      <CourseNotice />
      {teaching.allowed ? (
        <>
          <PageEditor key={page.id} course={course.id} page={page} modules={modules} chapters={[...new Set(lessons.flatMap((l) => l.chapter ?? []))]} access={course.courseAccess!} />
          {files}
        </>
      ) : (
        <article className="max-w-3xl space-y-7">
          <h2 className="font-display text-3xl font-medium [overflow-wrap:anywhere]">{page.title}</h2>
          <LessonContent lesson={{ ...page, quiz: page.questions }} />
          {page.files.length > 0 && files}
        </article>
      )}
    </div>
  );
}
