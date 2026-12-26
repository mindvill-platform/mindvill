import { PageWorking } from "@/components/ui/working";
import { Fragment, Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LessonBody } from "@/components/academy/lesson-body";
import { Quiz } from "@/components/academy/quiz";
import { LessonVideo } from "@/components/academy/video";
import { CheckIcon, PlayIcon } from "@/components/dashboard/icons";
import { apiFetch, ApiError, type AcademyCourse, type AcademyLesson } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getAcademy, lessonPath } from "@/lib/data";
import { finishLessonAction } from "../../actions";

export const metadata: Metadata = { title: "Lesson" };

export default function LessonPage({ params }: PageProps<"/dashboard/academy/[course]/[lesson]">) {
  return (
    <Suspense fallback={<PageWorking className="h-96" />}>
      <Lesson params={params} />
    </Suspense>
  );
}

async function Lesson({ params }: Pick<PageProps<"/dashboard/academy/[course]/[lesson]">, "params">) {
  await getCurrentUser();
  const { course: courseSlug, lesson: lessonSlug } = await params;
  const [{ courses }, lesson] = await Promise.all([
    getAcademy(),
    apiFetch<{ lesson: AcademyLesson }>(`/academy/${encodeURIComponent(courseSlug)}/${encodeURIComponent(lessonSlug)}`).then(
      (r) => r.lesson,
      (error) => {
        if (error instanceof ApiError && error.code === "pro_required") return "locked" as const;
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      },
    ),
  ]);
  if (lesson === "locked") redirect("/dashboard/academy");
  const course = courses.find((c) => c.slug === courseSlug);
  const at = course?.lessons.findIndex((l) => l.slug === lessonSlug) ?? -1;
  if (!lesson || !course || at < 0) notFound();

  const previous = course.lessons[at - 1];
  const next = course.lessons[at + 1];
  const nextPath = next ? lessonPath(course.slug, next.slug) : "/dashboard/academy";
  const button = "inline-flex h-11 items-center rounded-full px-5 text-sm font-semibold";
  const before = previous ? (
    <Link href={lessonPath(course.slug, previous.slug)} className={`${button} border border-sand bg-paper hover:bg-sand/50`}>← Previous</Link>
  ) : (
    <span />
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
      <aside className="hidden lg:block">
        <div className="sticky top-8 max-h-[calc(100dvh-4rem)] overflow-y-auto">
          <LessonList course={course} current={lessonSlug} />
        </div>
      </aside>
      <details className="rounded-2xl border border-sand bg-paper p-4 lg:hidden">
        <summary className="cursor-pointer font-semibold">Lesson {at + 1} of {course.lessons.length}: all lessons</summary>
        <div className="mt-3"><LessonList course={course} current={lessonSlug} /></div>
      </details>

      <article className="min-w-0 max-w-3xl space-y-7">
        <header>
          <p className="text-sm text-dust"><Link href="/dashboard/academy" className="font-semibold text-accent">Academy</Link> · {course.title}</p>
          <h1 className="font-display mt-2 text-[2.2rem] font-medium leading-[1.08] tracking-tight sm:text-[2.8rem]">{lesson.title}</h1>
          <div className="mt-5 flex items-center justify-between gap-3">
            {before}
            {next && <Link href={nextPath} className={`${button} bg-brand text-white hover:bg-brand-dark`}>Next →</Link>}
          </div>
        </header>
        {lesson.videoUrl && <LessonVideo key={lesson.id} url={lesson.videoUrl} title={lesson.title} />}
        {lesson.body && <LessonBody text={lesson.body} />}
        {lesson.quiz.length > 0 && <Quiz key={lesson.id} questions={lesson.quiz} />}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-sand pt-6">
          {before}
          <form action={finishLessonAction.bind(null, lesson.id, nextPath)}>
            <button type="submit" className={`${button} bg-brand text-white hover:bg-brand-dark`}>{next ? "Done, next lesson →" : "Finish the course"}</button>
          </form>
        </footer>
      </article>
    </div>
  );
}

function LessonList({ course, current }: { course: AcademyCourse; current: string }) {
  return (
    <nav aria-label={`Lessons in ${course.title}`}>
      <ol className="space-y-0.5 text-sm">
        {course.lessons.map((l, i) => (
          <Fragment key={l.slug}>
            {l.chapter && l.chapter !== course.lessons[i - 1]?.chapter && (
              <li className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-[0.12em] text-dust first:pt-0">{l.chapter}</li>
            )}
            <li>
              <Link
                href={lessonPath(course.slug, l.slug)}
                aria-current={l.slug === current ? "page" : undefined}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 ${l.slug === current ? "bg-forest font-semibold text-cream" : "text-ink/80 hover:bg-sand/60"}`}
              >
                <span className="min-w-0 flex-1">{l.title}</span>
                {l.hasVideo && <PlayIcon width={13} height={13} role="img" aria-label="Has a video" className="shrink-0 opacity-60" />}
                {l.done && <CheckIcon width={16} height={16} role="img" aria-label="Done" className={`shrink-0 ${l.slug === current ? "" : "text-forest"}`} />}
              </Link>
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
