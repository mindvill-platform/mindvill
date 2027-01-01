import { Suspense } from "react";
import type { Metadata } from "next";
import { Alert } from "@/components/ui/alert";
import { PageWorking } from "@/components/ui/working";
import { brand } from "@/lib/brand";
import { koboToInput } from "@/lib/money";
import { CourseNotice } from "../../products/course-notice";
import { FilesUploader } from "../../products/[productId]/files-uploader";
import { accessOptions } from "../options";
import { getStudio } from "./load";
import { AccessCard, CoverCard, DangerCard, DetailsCard } from "./settings";
import { card } from "@/lib/looks";

export const metadata: Metadata = { title: "Course" };

type Props = PageProps<"/dashboard/courses/[courseId]">;

export default function CourseSettingsPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<PageWorking className="h-96" />}>
      <Settings params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Settings({ params, searchParams }: Props) {
  const { course, lessons, teaching, students } = await getStudio((await params).courseId);
  const coverFailed = (await searchParams).cover === "failed" && !course.coverImageUrl;
  const canEdit = teaching.allowed;
  const files = course.files.filter((f) => !f.lessonId);
  return (
    <div className="space-y-6">
      {course.blockedAt && (
        <Alert>
          The {brand.name} team took this course down, so people can&apos;t see it and it can&apos;t be published: “{course.blockReason}”. Questions? Email{" "}
          <a href={`mailto:${brand.supportEmail}`} className="font-semibold underline">{brand.supportEmail}</a>.
        </Alert>
      )}
      <CourseNotice />
      {coverFailed && <Alert>Your course is saved, but the cover didn’t upload. Try adding it again below.</Alert>}
      {!lessons.length && canEdit && (
        <p className="rounded-2xl bg-accent/8 p-5 leading-relaxed">
          <strong className="font-semibold">Your course is saved, and only you can see it.</strong> Add the first page from “What’s inside”. One useful page is enough to publish; you can add more any time.
        </p>
      )}
      <CoverCard id={course.id} url={course.coverImageUrl} />
      <DetailsCard id={course.id} title={course.title} description={course.description ?? ""} />
      <AccessCard
        id={course.id}
        options={await accessOptions(course.id)}
        rules={{ access: course.courseAccess!, price: course.price ? koboToInput(course.price) : "", level: course.courseLevel ?? 2, days: course.courseDays ?? 7, productId: course.courseProductId }}
      />
      {(canEdit || files.length > 0) && (
        <section className={`${card} p-5 sm:p-6`}>
          <h2 className="text-lg font-semibold">Files for the whole course</h2>
          <p className="mb-4 mt-1 text-sm text-dust">Such as a workbook. To add a file to one page, open that page.</p>
          <FilesUploader productId={course.id} files={files} maxMb={course.limits.maxFileMb} readers="Students" readOnly={!canEdit} />
        </section>
      )}
      <DangerCard id={course.id} title={course.title} live={course.status === "published"} students={students} />
    </div>
  );
}
