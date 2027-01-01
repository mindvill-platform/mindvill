import type { ReactNode } from "react";
import Link from "next/link";
import type { AcademyLesson } from "@/lib/api";
import { LessonBody } from "./lesson-body";
import { LessonList, type ListedLesson } from "./lesson-list";
import { Quiz } from "./quiz";
import { LessonVideo } from "./video";

const button = "inline-flex h-11 items-center rounded-full px-5 text-sm font-semibold";

/** The video, text and quiz of a lesson */
export function LessonContent({ lesson }: { lesson: AcademyLesson }) {
  return (
    <>
      {lesson.videoUrl && <LessonVideo key={lesson.id} url={lesson.videoUrl} title={lesson.title} />}
      {lesson.body && <LessonBody text={lesson.body} />}
      {lesson.quiz.length > 0 && <Quiz key={`${lesson.id}-quiz`} questions={lesson.quiz} />}
    </>
  );
}

/** A lesson with the course's other lessons beside it. The Academy and creators' courses both use it. */
export function LessonPage({ courseTitle, crumb, lesson, lessons, current, finish, noun = "Lesson", files }: {
  courseTitle: string;
  /** Above the title: the way back to the course */
  crumb: ReactNode;
  lesson: AcademyLesson;
  lessons: (ListedLesson & { href: string })[];
  current: string;
  /** Records it as done and opens the next lesson, or the course after the last one */
  finish: (nextPath: string | null) => () => Promise<void>;
  /** What one of these is called. Creators' courses have pages. */
  noun?: "Lesson" | "Page";
  /** Things to download from this page */
  files?: ReactNode;
}) {
  const what = noun.toLowerCase();
  const at = lessons.findIndex((l) => l.key === current);
  const previous = lessons[at - 1];
  const next = lessons[at + 1];
  const list = <LessonList label={`${noun}s in ${courseTitle}`} lessons={lessons} current={current} />;
  const before = previous ? (
    <Link href={previous.href} className={`${button} border border-sand bg-paper hover:bg-sand/50`}>← Previous</Link>
  ) : (
    <span />
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
      <aside className="hidden lg:block">
        <div className="sticky top-8 max-h-[calc(100dvh-4rem)] overflow-y-auto">{list}</div>
      </aside>
      <details className="rounded-2xl border border-sand bg-paper p-4 lg:hidden">
        <summary className="cursor-pointer font-semibold">{noun} {at + 1} of {lessons.length}: all {what}s</summary>
        <div className="mt-3">{list}</div>
      </details>

      <article className="min-w-0 max-w-3xl space-y-7">
        <header>
          <p className="text-sm text-dust">{crumb}</p>
          <div className="mt-4 flex items-center gap-3 text-sm text-dust">
            <span className="shrink-0">{noun} {at + 1} of {lessons.length}</span>
            <div aria-hidden="true" className="h-1.5 max-w-60 flex-1 overflow-hidden rounded-full bg-sand"><div className="h-full rounded-full bg-brand" style={{ width: `${((at + 1) / lessons.length) * 100}%` }} /></div>
          </div>
          <h1 className="font-display mt-2 text-[2.2rem] font-medium leading-[1.08] tracking-tight [overflow-wrap:anywhere] sm:text-[2.8rem]">{lesson.title}</h1>
          <div className="mt-5 flex items-center justify-between gap-3">
            {before}
            {next && <Link href={next.href} className={`${button} bg-brand text-white hover:bg-brand-dark`}>Next →</Link>}
          </div>
        </header>
        <LessonContent lesson={lesson} />
        {files}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-sand pt-6">
          {before}
          <form action={finish(next?.href ?? null)}>
            <button type="submit" className={`${button} bg-brand text-white hover:bg-brand-dark`}>{next ? `Done, next ${what} →` : "Finish the course"}</button>
          </form>
        </footer>
      </article>
    </div>
  );
}
