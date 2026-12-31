import { PageWorking } from "@/components/ui/working";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowIcon } from "@/components/dashboard/icons";
import { CourseCover, CoverArt, CoverFan } from "@/components/academy/cover";
import { CreatorCourseCard, CreatorCourses } from "@/components/academy/creator-courses";
import { CourseShelf, Progress } from "@/components/academy/outline";
import type { AcademyCourse } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { brand } from "@/lib/brand";
import { coursePath, getAcademy, getProfile, getTeaching, lessonPath } from "@/lib/data";
import { secondary } from "@/lib/looks";
import { startAction } from "./actions";

export const metadata: Metadata = { title: "Academy" };

export default function AcademyPage() {
  return (
    <Suspense fallback={<PageWorking className="h-96" />}>
      <Academy />
    </Suspense>
  );
}

async function Academy() {
  await getCurrentUser();
  const [{ welcome, courses, creators, started }, teaching] = await Promise.all([getAcademy(), getTeaching()]);
  if (welcome && courses.length > 0) return <Welcome courses={courses} />;
  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[1.9rem] font-medium leading-tight tracking-tight sm:text-[2.2rem]">Academy</h1>
          <p className="mt-2 max-w-2xl text-dust">Learn a skill, then turn it into something you can sell.</p>
        </div>
        <Link href="/dashboard/courses" className={secondary}>{teaching.allowed ? "Your own courses" : "Teach a course"}</Link>
      </div>
      {started.length > 0 && (
        <section>
          <h2 className="mb-4 text-xl font-semibold">Courses you’ve started</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{started.slice(0, 6).map((c) => <li key={c.id} className="flex"><CreatorCourseCard course={c} done={c.done} inside /></li>)}</ul>
        </section>
      )}
      {courses.length === 0 && creators.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-sand p-8 text-center text-dust">The first lessons are on their way.</p>
      ) : (
        <>
          <CarryOn courses={courses} />
          {courses.length > 0 && (
            <section>
              <h2 className="mb-1 text-xl font-semibold">Free from {brand.name}</h2>
              <p className="mb-4 text-dust">Short courses on skills people pay for, and how to sell them.</p>
              <CourseShelf courses={courses} href={(c) => coursePath(c.slug)} progress />
            </section>
          )}
          {creators.length > 0 && (
            <section>
              <h2 className="mb-1 text-xl font-semibold">From creators</h2>
              <p className="mb-4 text-dust">Taught by people who sell on {brand.name}. Each creator chooses who can join.</p>
              <CreatorCourses courses={creators} inside />
            </section>
          )}
        </>
      )}
    </div>
  );
}

/** The first time only: pick a course and start, instead of a page of choices to work through */
async function Welcome({ courses }: { courses: AcademyCourse[] }) {
  const { fullName } = await getProfile();
  const name = fullName?.trim().split(/\s+/)[0];
  return (
    <div className="overflow-hidden rounded-3xl bg-night text-white dark:bg-forest">
      <div className="grid items-center gap-8 px-6 pt-10 sm:px-10 sm:pt-12 lg:grid-cols-[1.2fr_1fr] lg:px-14 lg:pt-14">
        <div className="animate-rise">
          <h1 className="font-headline text-[2.7rem] leading-[1] sm:text-6xl">Welcome to the Academy{name ? `, ${name}` : ""}.</h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/80">Short lessons on skills people pay for, and on how to sell them. All of it is free, and your place is saved, so you can stop and come back any time.</p>
        </div>
        <CoverFan courses={courses.map((c, index) => ({ index, title: c.title }))} className="mx-auto w-full max-w-60 sm:max-w-xs lg:max-w-none" />
      </div>
      <div className="mt-10 animate-rise border-t border-white/12 px-6 py-8 [animation-delay:150ms] sm:px-10 lg:px-14">
        <h2 className="text-xl font-semibold">What do you want to learn first?</h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {courses.slice(0, 4).map((c, index) => (
            <li key={c.slug}>
              <form action={startAction.bind(null, lessonPath(c.slug, c.lessons[0]!.slug))} className="h-full">
                <button type="submit" className="group flex h-full w-full items-center gap-4 rounded-2xl border border-white/15 bg-white/6 p-3 text-left hover:border-white/40 hover:bg-white/10">
                  <CoverArt index={index} className="h-16 w-12 shrink-0 rounded-r-md rounded-l-[3px] ring-1 ring-white/20" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-snug [overflow-wrap:anywhere]">{c.title}</span>
                    <span className="mt-1 block text-sm text-white/70">{c.subject}</span>
                  </span>
                  <ArrowIcon className="mr-1 shrink-0 text-white/60 transition-transform group-hover:translate-x-1 group-hover:text-white" />
                </button>
              </form>
            </li>
          ))}
        </ul>
        <form action={startAction.bind(null, "/dashboard/academy")} className="mt-6">
          <button type="submit" className="min-h-10 font-semibold text-white/80 underline-offset-4 hover:text-white hover:underline">Let me look around first</button>
        </form>
      </div>
    </div>
  );
}

/** The course they were last in, if there's more of it */
function CarryOn({ courses }: { courses: AcademyCourse[] }) {
  const course = courses.filter((c) => c.lastDoneAt && c.lessons.some((l) => !l.done)).sort((a, b) => b.lastDoneAt!.localeCompare(a.lastDoneAt!))[0];
  if (!course) return null;
  const next = course.lessons.find((l) => !l.done)!;
  const done = course.lessons.filter((l) => l.done).length;
  return (
    <section className="flex items-center gap-5 rounded-2xl border border-sand bg-paper p-5 sm:gap-8 sm:p-7">
      <CourseCover index={courses.indexOf(course)} title={course.title} className="w-24 shrink-0 -rotate-3 sm:w-32" />
      <div className="min-w-0 flex-1">
        <h2 className="text-sm text-dust">Carry on with {course.title}</h2>
        <p className="font-display mt-1 text-xl font-medium leading-snug [overflow-wrap:anywhere] sm:text-2xl">{next.title}</p>
        <div className="mt-4 flex max-w-md items-center gap-3 text-sm text-dust"><Progress done={done} total={course.lessons.length} className="flex-1" />{done} of {course.lessons.length} done</div>
        <Link href={lessonPath(course.slug, next.slug)} className="mt-5 inline-flex h-11 items-center rounded-full bg-brand px-5 font-semibold text-white hover:bg-brand-dark">Continue ({next.minutes} min)</Link>
      </div>
    </section>
  );
}
