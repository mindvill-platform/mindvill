"use client";

import Link from "next/link";
import { useState } from "react";
import { SearchIcon } from "@/components/dashboard/icons";
import type { CreatorCourse } from "@/lib/api";
import { accessLabel, type CourseAccess } from "@/lib/course-access";
import { CoverArt } from "./cover";
import { Progress } from "./outline";

const FILTERS: { label: string; has: (access: CourseAccess) => boolean }[] = [
  { label: "All", has: () => true },
  { label: "Free", has: (a) => a === "open" },
  { label: "Paid", has: (a) => a === "purchase" || a === "product" },
  { label: "For members", has: (a) => a === "members" || a === "level" || a === "time" },
];
const PAGE = 12;

/** Courses by Pro creators, to look through. `inside`: they're signed in, so a card goes straight to the course. */
export function CreatorCourses({ courses, inside }: { courses: CreatorCourse[]; inside: boolean }) {
  const [filter, setFilter] = useState(0);
  const [text, setText] = useState("");
  const [most, setMost] = useState(PAGE);
  const wanted = text.trim().toLowerCase();
  const found = courses.filter((c) => FILTERS[filter]!.has(c.access) && (!wanted || `${c.title} ${c.store.name}`.toLowerCase().includes(wanted)));
  const filters = FILTERS.map((f, i) => ({ ...f, i, n: courses.filter((c) => f.has(c.access)).length })).filter((f) => f.i === 0 || f.n > 0);
  return (
    <div className="space-y-5">
      {courses.length > 3 && (
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Which courses" className="flex flex-wrap gap-1.5">
            {filters.map((f) => (
              <button key={f.label} type="button" aria-pressed={filter === f.i} onClick={() => { setFilter(f.i); setMost(PAGE); }} className={`h-10 rounded-full border px-4 text-sm font-semibold ${filter === f.i ? "border-accent bg-accent/10 text-accent" : "border-sand bg-paper text-dust hover:text-ink"}`}>{f.label}</button>
            ))}
          </div>
          <label className="flex h-10 min-w-0 flex-1 basis-52 items-center gap-2 rounded-full border border-sand bg-paper px-4 focus-within:border-accent sm:max-w-xs">
            <SearchIcon width={17} height={17} className="shrink-0 text-dust" />
            <input type="search" value={text} onChange={(e) => { setText(e.target.value); setMost(PAGE); }} aria-label="Find a course" placeholder="Find a course" className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-dust sm:text-sm" />
          </label>
        </div>
      )}
      {found.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {found.slice(0, most).map((c) => <li key={c.id} className="flex"><CreatorCourseCard course={c} inside={inside} /></li>)}
        </ul>
      ) : <p role="status" className="rounded-2xl border border-dashed border-sand p-8 text-center text-dust">No courses match that. Try another word.</p>}
      {found.length > most && <button type="button" onClick={() => setMost(most + PAGE)} className="mx-auto flex h-11 items-center rounded-full border border-sand bg-paper px-6 text-sm font-semibold hover:bg-sand/50">Show more</button>}
    </div>
  );
}

export function CreatorCourseCard({ course: c, inside, done = 0 }: { course: CreatorCourse; inside: boolean; done?: number }) {
  return (
    <Link href={inside ? `/learn/${c.id}` : `/creator/${c.store.slug}/${c.slug}`} className="group flex w-full flex-col overflow-hidden rounded-2xl border border-sand bg-paper text-ink transition-[border-color,box-shadow] hover:border-accent/50 hover:shadow-[0_18px_36px_-26px_rgba(0,0,0,.5)]">
      <span className="block aspect-[16/9] overflow-hidden bg-sand">
        {c.coverImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.coverImageUrl} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        ) : <CoverArt index={c.title.length} className="h-full w-full" />}
      </span>
      <span className="flex flex-1 flex-col p-4 sm:p-5">
        <span className="line-clamp-2 text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{c.title}</span>
        {c.description && <span className="mt-1.5 line-clamp-2 text-[0.95rem] leading-relaxed text-dust">{c.description}</span>}
        <span className="mt-4 flex min-w-0 items-center gap-2 text-sm">
          {c.store.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.store.logoUrl} alt="" loading="lazy" className="h-6 w-6 rounded-full object-cover" />
          ) : <span aria-hidden="true" className="grid h-6 w-6 place-items-center rounded-full bg-night text-xs font-semibold text-white dark:bg-forest">{c.store.name.trim().charAt(0).toUpperCase()}</span>}
          <span className="truncate">{c.store.name}</span>
        </span>
        <span className="mt-auto flex items-center justify-between gap-3 pt-4 text-sm">
          {done > 0
            ? <><Progress done={done} total={c.lessonCount} className="flex-1" /><span className="font-semibold">{done >= c.lessonCount ? "Finished" : `${done} of ${c.lessonCount} done`}</span></>
            : <><span className="font-semibold text-accent">{accessLabel(c.access, c.price)}</span><span className="text-dust">{c.lessonCount} {c.lessonCount === 1 ? "page" : "pages"}</span></>}
        </span>
      </span>
    </Link>
  );
}
