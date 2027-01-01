import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { EyeIcon } from "@/components/dashboard/icons";
import { accessLabel } from "@/lib/course-access";
import { getMyStore } from "@/lib/data";
import { learnPath } from "@/lib/learn";
import { small } from "@/lib/looks";
import { productPath } from "@/lib/site";
import { StatusBadge } from "../../products/status-badge";
import { getStudio } from "./load";
import { Outline } from "./outline";
import { PublishButton } from "./publish-button";
import { StudioFrame } from "./studio-frame";

type Props = { params: Promise<{ courseId: string }> };

/** The course's own workspace: its outline on one side, whatever is open on the other */
export default function StudioLayout({ children, params }: { children: ReactNode } & Props) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<div className="h-20 animate-pulse rounded-2xl bg-sand/50" />}>
        <Bar params={params} />
      </Suspense>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-sand/50" />}>
        <StudioFrame outline={<Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-sand/50" />}><Tree params={params} /></Suspense>}>{children}</StudioFrame>
      </Suspense>
    </div>
  );
}

async function Bar({ params }: Props) {
  const { course, students, teaching } = await getStudio((await params).courseId);
  const store = await getMyStore();
  const listed = course.status === "published" && course.courseAccess !== "private" && store;
  return (
    <header>
      <Link href="/dashboard/courses" className="text-sm font-semibold text-accent">← Courses</Link>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          <h1 className="font-display text-2xl font-medium leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-[1.9rem]">
            <Link href={`/dashboard/courses/${course.id}`}>{course.title}</Link>
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-dust">
            <StatusBadge status={course.status} blocked={!!course.blockedAt} />
            <span>{accessLabel(course.courseAccess!, course.price)}</span>
            <span>{students} {students === 1 ? "student" : "students"}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={learnPath(course.id)} className={small}><EyeIcon width={16} height={16} /> See it as a student</Link>
          {listed && <a href={productPath(store.slug, course.slug)} target="_blank" rel="noreferrer" className={small}>Store page ↗</a>}
          {course.status !== "published" && <PublishButton id={course.id} problems={teaching.allowed ? course.publishProblems : [...course.publishProblems, "Go Pro again"]} />}
        </div>
      </div>
    </header>
  );
}

async function Tree({ params }: Props) {
  const { course, modules, lessons, teaching } = await getStudio((await params).courseId);
  return <Outline course={course.id} modules={modules} pages={lessons} canEdit={teaching.allowed} />;
}
