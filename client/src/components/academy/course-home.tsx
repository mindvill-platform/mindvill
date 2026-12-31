import type { ReactNode } from "react";
import Link from "next/link";
import { primary } from "@/lib/looks";
import type { StudentLesson } from "@/lib/delivery";
import { CourseMap, mapFacts } from "./course-map";
import { CoverArt } from "./cover";
import { Progress } from "./outline";

/** The front page of a creator's course for someone taking it. `open`: they can read the pages. */
export function CourseHome({ course, by, pages, href, open, children }: {
  course: { title: string; description: string | null; coverImageUrl: string | null };
  /** "by Ada Study Hub", with its link */
  by: ReactNode;
  pages: StudentLesson[];
  href: (page: { id: string }) => string;
  open: boolean;
  /** Between the top and the list of pages */
  children?: ReactNode;
}) {
  const done = pages.filter((p) => p.done).length;
  const next = pages.find((p) => !p.done) ?? pages[0];
  const finished = pages.length > 0 && done === pages.length;
  return (
    <div className="space-y-8 text-ink">
      <header className="grid gap-6 overflow-hidden rounded-3xl bg-night text-white dark:bg-forest sm:grid-cols-[1.1fr_1fr]">
        <div className="order-2 flex flex-col justify-center p-6 pt-0 sm:order-1 sm:p-9">
          <h1 className="font-headline text-[2.3rem] leading-[1.02] [overflow-wrap:anywhere] sm:text-5xl">{course.title}</h1>
          <p className="mt-3 text-white/80">{by}</p>
          {course.description && <p className="mt-4 whitespace-pre-line leading-relaxed text-white/85 [overflow-wrap:anywhere]">{course.description}</p>}
          <p className="mt-4 text-sm text-white/70">{mapFacts(pages)}</p>
          {open && next && (
            <div className="mt-6">
              <Link href={href(next)} className={`${primary} h-12 px-6 text-base`}>{done === 0 ? "Start the course" : finished ? "Go through it again" : "Continue"}</Link>
              {done > 0 && (
                <div className="mt-5 flex max-w-sm items-center gap-3 text-sm font-semibold">
                  <Progress done={done} total={pages.length} className="flex-1 bg-white/20" />
                  {finished ? "Finished" : `${done} of ${pages.length} done`}
                </div>
              )}
            </div>
          )}
        </div>
        <div className="order-1 aspect-[16/9] sm:order-2 sm:aspect-auto sm:min-h-72">
          {course.coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={course.coverImageUrl} alt="" className="h-full w-full object-cover" />
          ) : <CoverArt index={course.title.length} className="h-full w-full" />}
        </div>
      </header>
      {children}
      {pages.length > 0 ? <CourseMap pages={pages} href={(p) => (open ? href(p) : null)} current={open && done > 0 && !finished ? next?.id : undefined} /> : <p className="rounded-2xl border border-dashed border-sand p-8 text-center text-dust">The pages are being updated. Please check back soon.</p>}
    </div>
  );
}
