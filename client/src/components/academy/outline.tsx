import Link from "next/link";
import { BookIcon, CheckIcon, ChevronIcon, LockIcon, PlayIcon } from "@/components/dashboard/icons";
import type { CourseOutline as Course, LessonOutline } from "@/lib/api";
import { CourseCover, CoverArt } from "./cover";

export const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;
export const howLong = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr${minutes % 60 ? ` ${minutes % 60} min` : ""}`);

/** "3 parts · 12 lessons · 4 with video · 44 min" */
export function CourseFacts({ course, className = "" }: { course: Course; className?: string }) {
  const videos = course.lessons.filter((l) => l.hasVideo).length;
  const parts = groups(course.lessons).filter((g) => g.chapter).length;
  const facts = [parts > 1 && count(parts, "part"), count(course.lessons.length, "lesson"), videos > 0 && `${videos} with video`, howLong(course.lessons.reduce((sum, l) => sum + l.minutes, 0))];
  return <p className={`text-sm text-dust ${className}`}>{facts.filter(Boolean).join(" · ")}</p>;
}

/** Lessons in a row with the same chapter belong together */
function groups(lessons: LessonOutline[]) {
  const out: { chapter: string | null; lessons: LessonOutline[] }[] = [];
  for (const l of lessons) {
    const last = out.at(-1);
    if (last && last.chapter === l.chapter) last.lessons.push(l);
    else out.push({ chapter: l.chapter, lessons: [l] });
  }
  return out;
}

export function Progress({ done, total, className = "" }: { done: number; total: number; className?: string }) {
  return (
    <div aria-hidden="true" className={`h-1.5 overflow-hidden rounded-full bg-sand ${className}`}>
      <div className="h-full origin-left animate-[fill-x_.8s_cubic-bezier(.2,.7,.2,1)] rounded-full bg-brand" style={{ width: `${(done / total) * 100}%` }} />
    </div>
  );
}

/** The course's parts, each opening to its lessons. `locked`: the reader needs an account to open that lesson. */
export function CourseOutline({ course, index, href, locked, current }: {
  course: Course;
  index: number;
  href: (lesson: LessonOutline) => string;
  locked?: (lesson: LessonOutline) => boolean;
  /** The lesson that's next, or open */
  current?: string;
}) {
  const rows = (list: LessonOutline[]) => (
    <ol className="p-2 sm:p-3">
      {list.map((l) => {
        const shut = locked?.(l) ?? false;
        const Icon = l.done ? CheckIcon : l.hasVideo ? PlayIcon : BookIcon;
        return (
          <li key={l.slug}>
            <Link href={href(l)} aria-current={l.slug === current ? "step" : undefined} className="flex items-center gap-3 rounded-xl p-2 hover:bg-sand/40 aria-[current]:bg-accent/8 sm:gap-4 sm:px-3">
              <span className="relative grid h-11 w-[4.4rem] shrink-0 place-items-center overflow-hidden rounded-lg">
                <CoverArt index={index} className="absolute inset-0 h-full w-full" />
                <span className={`relative grid h-7 w-7 place-items-center rounded-full ${l.done ? "bg-brand text-white ring-2 ring-snow" : "bg-snow text-coal"}`}><Icon width={16} height={16} /></span>
              </span>
              <span className="min-w-0 flex-1 font-medium leading-snug [overflow-wrap:anywhere]">
                {l.title}
                {l.done && <span className="sr-only"> (done)</span>}
                {l.hasVideo && <span className="sr-only"> (has a video)</span>}
                {shut && <span className="sr-only"> (needs a free account)</span>}
              </span>
              <span className="flex shrink-0 items-center gap-2 text-sm text-dust">
                <span className="tabular">{l.minutes} min</span>
                {locked && <LockIcon width={16} height={16} className={shut ? "" : "invisible"} />}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
  const parts = groups(course.lessons);
  return (
    <div className="overflow-hidden rounded-2xl border border-sand bg-paper">
      {parts.length === 1 && !parts[0]!.chapter
        ? rows(course.lessons)
        : parts.map((g, i) => (
            <details key={i} open className="group border-b border-sand last:border-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 hover:bg-sand/30 sm:px-6 [&::-webkit-details-marker]:hidden">
                <h3 className="font-semibold [overflow-wrap:anywhere]">{g.chapter ?? "More lessons"}</h3>
                <span className="flex shrink-0 items-center gap-2 text-sm text-dust">{count(g.lessons.length, "lesson")}<ChevronIcon width={18} height={18} className="transition-transform duration-200 group-open:rotate-180" /></span>
              </summary>
              <div className="-mt-2">{rows(g.lessons)}</div>
            </details>
          ))}
    </div>
  );
}

/** Every course, those on the same subject side by side */
export function CourseShelf({ courses, href, progress }: { courses: Course[]; href: (course: Course) => string; progress?: boolean }) {
  const subjects = [...new Set(courses.map((c) => c.subject))];
  const shelf = courses.map((course, index) => ({ course, index })).sort((a, b) => subjects.indexOf(a.course.subject) - subjects.indexOf(b.course.subject));
  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      {shelf.map(({ course, index }) => {
        const done = course.lessons.filter((l) => l.done).length;
        const all = done === course.lessons.length;
        return (
          <li key={course.slug} className="flex">
            <Link href={href(course)} className="group flex w-full gap-4 rounded-2xl border border-sand bg-paper p-4 transition-colors hover:border-accent/50 sm:gap-6 sm:p-5">
              <CourseCover index={index} title={course.title} className="w-24 shrink-0 self-start transition-transform duration-300 group-hover:-rotate-2 sm:w-32" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm text-dust">{course.subject}</span>
                <span className="font-display mt-0.5 text-xl font-medium leading-snug [overflow-wrap:anywhere]">{course.title}</span>
                <span className="mb-3 mt-1.5 line-clamp-3 text-[0.95rem] leading-relaxed text-dust">{course.summary}</span>
                <span className="mt-auto block">
                  <CourseFacts course={course} />
                  {progress && done > 0 && (
                    <>
                      <Progress done={done} total={course.lessons.length} className="mt-3" />
                      <span className="mt-2 block text-sm font-semibold">{all ? "Finished" : `${done} of ${course.lessons.length} done`}</span>
                    </>
                  )}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
