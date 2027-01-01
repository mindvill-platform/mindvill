import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CourseHome } from "@/components/academy/course-home";
import { PageFiles } from "@/components/academy/page-files";
import { WaysIn } from "@/components/academy/ways-in";
import { StorefrontShell } from "@/components/storefront/parts";
import { getCurrentUser } from "@/lib/auth";
import { getLearnCourse, learnLessonPath, learnPath } from "@/lib/learn";
import { productPath, storePath } from "@/lib/site";

export const metadata: Metadata = { title: "Course", robots: { index: false } };

type Props = PageProps<"/learn/[course]">;

export default function LearnCoursePage({ params, searchParams }: Props) {
  return (
    <StorefrontShell>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-frost/70" />}>
        <Course params={params} searchParams={searchParams} />
      </Suspense>
    </StorefrontShell>
  );
}

async function Course({ params, searchParams }: Props) {
  await getCurrentUser();
  const { course: id } = await params;
  const data = await getLearnCourse(id);
  if (!data) notFound();
  // Someone who bought it has their progress with their purchase
  if (data.token) redirect(`/download/${data.token}`);
  const { course, store, mine, verdict, ways, lessons, files, listed } = data;
  const shop = productPath(store.slug, course.slug);
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <p className="flex flex-wrap justify-between gap-3 text-sm font-semibold">
        <Link href="/dashboard/academy" className="text-accent">← Academy</Link>
        {mine && <Link href={`/dashboard/courses/${course.id}`} className="text-accent">Edit this course</Link>}
      </p>
      {(await searchParams).error && <p role="alert" className="rounded-2xl bg-clay/10 p-4 text-clay">The download didn’t start. Please try again.</p>}
      {mine && <p className="rounded-2xl bg-accent/8 p-4 text-sm">This is what your students see. Hidden pages aren’t listed.</p>}
      <CourseHome course={course} by={<>by <Link href={storePath(store.slug)} className="font-semibold underline-offset-2 hover:underline">{store.name}</Link></>} pages={lessons} href={(p) => learnLessonPath(course.id, p.id)} open={verdict.allowed}>
        <WaysIn ways={ways} verdict={verdict} store={store} buy={listed ? shop : storePath(store.slug)} />
        {verdict.allowed && <PageFiles files={files} title="Files for the whole course" href={(f) => `${learnPath(course.id)}/files/${f.id}`} />}
      </CourseHome>
    </div>
  );
}
