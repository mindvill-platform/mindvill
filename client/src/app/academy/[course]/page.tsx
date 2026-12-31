import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CourseCover } from "@/components/academy/cover";
import { CourseFacts, CourseOutline } from "@/components/academy/outline";
import { getPublicCourses, publicCoursePath, publicLessonPath, thenOpen } from "@/lib/academy";
import { brand } from "@/lib/brand";

type Props = PageProps<"/academy/[course]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { course: slug } = await params;
  const courses = await getPublicCourses();
  const course = courses?.find((c) => c.slug === slug);
  if (courses && !course) notFound();
  if (!course) return { title: "Academy" };
  return { title: `${course.title}: a free course`, description: course.summary, openGraph: { title: course.title, description: `${course.summary} A free course from ${brand.name} Academy.` } };
}

export default function PublicCoursePage({ params }: Props) {
  return (
    <div className="mx-auto min-h-[60vh] max-w-4xl px-5 pb-20 pt-8 lg:px-8">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-frost" />}>
        <Course params={params} />
      </Suspense>
    </div>
  );
}

async function Course({ params }: Pick<Props, "params">) {
  const { course: slug } = await params;
  const courses = await getPublicCourses();
  if (!courses) return <p className="py-20 text-center text-lg text-slate-ink">We couldn’t load this course. Refresh the page to try again.</p>;
  const index = courses.findIndex((c) => c.slug === slug);
  const course = courses[index];
  if (!course) notFound();
  const first = course.lessons[0]!;
  return (
    <div className="space-y-12">
      <Link href="/academy" className="block w-fit text-sm font-semibold text-brand">← All courses</Link>
      <header className="flex flex-col gap-7 sm:flex-row sm:items-center sm:gap-12">
        <CourseCover index={index} title={course.title} className="w-40 shrink-0 sm:w-56" />
        <div className="min-w-0 flex-1">
          <h1 className="text-balance font-headline text-[2.6rem] leading-[1] text-night [overflow-wrap:anywhere] sm:text-6xl">{course.title}</h1>
          <p className="mt-4 text-lg leading-relaxed text-slate-ink">{course.summary}</p>
          <CourseFacts course={course} className="mt-4" />
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href={publicLessonPath(course.slug, first.slug)} className="inline-flex h-13 items-center rounded-full bg-brand px-7 text-lg font-semibold text-white hover:bg-brand-dark">Read the first lesson</Link>
            <Link href={thenOpen("/login", publicCoursePath(course.slug))} className="font-semibold text-night hover:text-brand">I have an account</Link>
          </div>
        </div>
      </header>
      <section>
        <h2 className="mb-1 font-headline text-3xl text-night">What’s inside</h2>
        <p className="mb-5 text-slate-ink">All of it is free. Lessons with a lock need an account, which is free too.</p>
        <CourseOutline course={course} index={index} href={(l) => publicLessonPath(course.slug, l.slug)} locked={(l) => l !== first} />
      </section>
    </div>
  );
}
