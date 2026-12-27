import { PageWorking } from "@/components/ui/working";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CheckIcon, PlayIcon } from "@/components/dashboard/icons";
import { getCurrentUser } from "@/lib/auth";
import { getAcademy, getProPlan, lessonPath } from "@/lib/data";

export const metadata: Metadata = { title: "Academy" };

export default function AcademyPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[1.9rem] font-medium leading-tight tracking-tight sm:text-[2.2rem]">Academy</h1>
        <p className="mt-3 max-w-2xl text-dust">Learn a skill, then turn it into something you can sell. Short lessons in plain words, with video where seeing it helps.</p>
      </div>
      <Suspense fallback={<PageWorking className="h-96" />}>
        <Courses />
      </Suspense>
    </div>
  );
}

async function Courses() {
  await getCurrentUser();
  const [{ canRead, courses }, pro] = await Promise.all([getAcademy(), getProPlan()]);
  if (courses.length === 0) return <p className="rounded-2xl border border-dashed border-sand p-8 text-center text-dust">The first lessons are on their way.</p>;

  return (
    <>
      {!canRead && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cream/10 bg-forest p-6 text-cream sm:p-8">
          <div>
            <p className="font-display text-2xl font-medium">The Academy is part of Pro</p>
            <p className="mt-1 text-sm text-cream/75">{pro?.open ? "Go Pro to open every lesson below." : "Pro isn't on sale right now."}</p>
          </div>
          {pro?.open && <Link href="/dashboard/pro" className="inline-flex h-11 items-center rounded-full bg-accent px-5 font-semibold text-white hover:bg-accent-dark">See Pro</Link>}
        </section>
      )}
      {[...new Set(courses.map((c) => c.subject))].map((subject) => (
        <section key={subject} className="mt-8 first:mt-0">
          <h2 className="font-display mb-3 text-2xl font-medium">{subject}</h2>
          <ul className="grid gap-5 lg:grid-cols-2">
            {courses.filter((c) => c.subject === subject).map((course) => {
              const done = course.lessons.filter((l) => l.done).length;
              const videos = course.lessons.filter((l) => l.hasVideo).length;
              const next = course.lessons.find((l) => !l.done) ?? course.lessons[0]!;
              return (
                <li key={course.slug} className="flex flex-col rounded-2xl border border-sand bg-paper p-5 sm:p-6">
                  <h3 className="font-display text-xl font-medium">{course.title}</h3>
                  <p className="mt-1 text-dust">{course.summary}</p>
                  <p className="mt-4 text-sm font-semibold">
                    {canRead ? `${done} of ${course.lessons.length} lessons done` : `${course.lessons.length} ${course.lessons.length === 1 ? "lesson" : "lessons"}`}
                    <span className="font-normal text-dust">{videos ? ` · ${videos} with video` : ""}</span>
                  </p>
                  {canRead && (
                    <div aria-hidden className="mt-2 h-2 overflow-hidden rounded-full bg-sand">
                      <div className="h-full rounded-full bg-forest" style={{ width: `${(done / course.lessons.length) * 100}%` }} />
                    </div>
                  )}
                  <details className="mt-4 text-sm">
                    <summary className="cursor-pointer font-semibold text-accent">See the lessons</summary>
                    <ol className="mt-2 space-y-1">
                      {course.lessons.map((l) => (
                        <li key={l.slug} className="flex items-center gap-2 py-0.5">
                          {l.done ? <CheckIcon width={16} height={16} className="shrink-0 text-forest" /> : <span aria-hidden className="h-4 w-4 shrink-0 rounded-full border border-sand" />}
                          {canRead ? <Link href={lessonPath(course.slug, l.slug)} className="hover:underline">{l.title}</Link> : <span className="text-dust">{l.title}</span>}
                          {l.hasVideo && <PlayIcon width={14} height={14} role="img" aria-label="Has a video" className="shrink-0 text-dust" />}
                          {l.done && <span className="sr-only">Done</span>}
                        </li>
                      ))}
                    </ol>
                  </details>
                  {canRead && (
                    <Link href={lessonPath(course.slug, next.slug)} className="mt-5 inline-flex h-11 items-center justify-center self-start rounded-full bg-brand px-5 font-semibold text-white hover:bg-brand-dark">
                      {done === 0 ? "Start" : done === course.lessons.length ? "Read again" : "Continue"}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
