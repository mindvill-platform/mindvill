import { PageWorking } from "@/components/ui/working";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CourseCover } from "@/components/academy/cover";
import { CourseFacts, CourseOutline, Progress } from "@/components/academy/outline";
import { getCurrentUser } from "@/lib/auth";
import { coursePath, getAcademy, lessonPath } from "@/lib/data";

export const metadata: Metadata = { title: "Course" };

export default function CoursePage({ params }: PageProps<"/dashboard/academy/[course]">) {
  return (
    <Suspense fallback={<PageWorking className="h-96" />}>
      <Course params={params} />
    </Suspense>
  );
}

const button = "inline-flex h-12 items-center rounded-full px-6 font-semibold";

async function Course({ params }: Pick<PageProps<"/dashboard/academy/[course]">, "params">) {
  await getCurrentUser();
  const { course: slug } = await params;
  const { courses } = await getAcademy();
  const index = courses.findIndex((c) => c.slug === slug);
  const course = courses[index];
  if (!course) notFound();
  const total = course.lessons.length;
  const done = course.lessons.filter((l) => l.done).length;
  const next = course.lessons.find((l) => !l.done);
  const after = courses.find((c) => c !== course && c.lessons.some((l) => !l.done));
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <Link href="/dashboard/academy" className="block w-fit text-sm font-semibold text-accent">← Academy</Link>
      <header className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-10">
        <CourseCover index={index} title={course.title} className="w-36 shrink-0 sm:w-48" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[2rem] font-medium leading-[1.1] tracking-tight [overflow-wrap:anywhere] sm:text-[2.6rem]">{course.title}</h1>
          <p className="mt-3 text-lg leading-relaxed text-dust">{course.summary}</p>
          <CourseFacts course={course} className="mt-4" />
          {done > 0 && <div className="mt-4 flex max-w-md items-center gap-3 text-sm font-semibold"><Progress done={done} total={total} className="flex-1" />{done} of {total} done</div>}
          <Link href={lessonPath(course.slug, (next ?? course.lessons[0]!).slug)} className={`${button} mt-6 ${next ? "bg-brand text-white hover:bg-brand-dark" : "border border-sand bg-paper hover:bg-sand/50"}`}>
            {done === 0 ? "Start the first lesson" : next ? "Continue" : "Read it again"}
          </Link>
        </div>
      </header>

      {!next && (
        <section className="rounded-2xl bg-night p-6 text-white dark:bg-forest sm:p-8">
          <h2 className="font-headline text-3xl leading-tight">You finished the course. Now put it to work.</h2>
          <p className="mt-2 max-w-xl leading-relaxed text-white/80">Turn what you learned into something people can buy: a guide, a template, or an hour of your time.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/dashboard/products/new" className={`${button} bg-snow text-coal hover:bg-white/90`}>Create a product</Link>
            {after && <Link href={coursePath(after.slug)} className={`${button} border border-white/25 hover:bg-white/10`}>Try another course</Link>}
          </div>
        </section>
      )}

      <section>
        <h2 className="font-display mb-4 text-2xl font-medium">Lessons</h2>
        <CourseOutline course={course} index={index} href={(l) => lessonPath(course.slug, l.slug)} current={done > 0 ? next?.slug : undefined} />
      </section>
    </div>
  );
}
