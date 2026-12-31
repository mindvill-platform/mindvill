import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { adminFetch, type AdminCourse } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { Badge, Card, Empty, PageTitle, Skeleton } from "../parts";
import { moveAction } from "./actions";
import { CourseForm, DeleteButton } from "./forms";

export const metadata: Metadata = { title: "Academy" };

export default function AdminAcademy() {
  return (
    <>
      <PageTitle sub="Free courses that bring people to Mindvill. Anyone can read the first lesson of a course. The rest need a free account.">Academy</PageTitle>
      <Suspense fallback={<Skeleton h="h-96" />}>
        <Courses />
      </Suspense>
    </>
  );
}

function Move({ kind, id, first, last, name }: { kind: "courses" | "lessons"; id: string; first: boolean; last: boolean; name: string }) {
  const button = "flex h-9 w-9 items-center justify-center rounded-full bg-sand/60 text-sm hover:bg-sand disabled:opacity-30";
  return (
    <span className="flex shrink-0 gap-1">
      <form action={moveAction.bind(null, kind, id, "up")}><button disabled={first} aria-label={`Move ${name} up`} className={button}>↑</button></form>
      <form action={moveAction.bind(null, kind, id, "down")}><button disabled={last} aria-label={`Move ${name} down`} className={button}>↓</button></form>
    </span>
  );
}

async function Courses() {
  await getCurrentUser();
  const { courses } = await adminFetch<{ courses: AdminCourse[] }>("/academy");
  const subjects = [...new Set(courses.map((c) => c.subject))];
  return (
    <div className="space-y-6">
      {courses.length === 0 && <Empty>No courses yet. Add the first one below.</Empty>}
      {courses.map((c, i) => (
        <Card key={c.id} className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-medium">{c.title}</h2>
              <p className="mt-0.5 text-sm text-dust">{c.summary}</p>
              <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-dust"><Badge tone={c.publishedAt ? "good" : "waiting"}>{c.publishedAt ? "Published" : "Hidden"}</Badge>{c.subject}</p>
            </div>
            <Move kind="courses" id={c.id} first={i === 0} last={i === courses.length - 1} name={c.title} />
          </div>
          {c.lessons.length > 0 && (
            <ol className="mt-4 divide-y divide-sand border-y border-sand">
              {c.lessons.map((l, n) => (
                <li key={l.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/academy/lessons/${l.id}`} className="font-semibold text-accent hover:text-accent-dark">{l.title}</Link>
                    <p className="text-xs text-dust">
                      {[l.chapter, l.hasVideo && "video", l.hasQuiz && "quiz", `finished by ${l.finished}`, !l.publishedAt && "hidden"].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <Move kind="lessons" id={l.id} first={n === 0} last={n === c.lessons.length - 1} name={l.title} />
                </li>
              ))}
            </ol>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link href={`/admin/academy/lessons/new?course=${c.id}`} className="inline-flex h-10 items-center rounded-full bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">Add a lesson</Link>
            {c.lessons.length === 0 && <DeleteButton kind="courses" id={c.id} warning="Delete this course?" />}
          </div>
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold text-accent">Edit course details</summary>
            <CourseForm course={c} subjects={subjects} />
          </details>
        </Card>
      ))}
      <Card className="p-5">
        <h2 className="font-display text-2xl font-medium">Add a course</h2>
        <CourseForm course={null} subjects={subjects} />
      </Card>
    </div>
  );
}
