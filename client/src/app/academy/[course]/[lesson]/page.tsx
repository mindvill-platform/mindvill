import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CourseCover } from "@/components/academy/cover";
import { LessonContent } from "@/components/academy/lesson-page";
import { getFreeLesson, getPublicCourses, publicCoursePath, publicLessonPath, thenOpen } from "@/lib/academy";

type Props = PageProps<"/academy/[course]/[lesson]">;

/** Null while the courses can't be loaded. Not found if there's no such lesson. */
async function find(params: Props["params"]) {
  const { course: courseSlug, lesson: lessonSlug } = await params;
  const courses = await getPublicCourses();
  if (!courses) return null;
  const index = courses.findIndex((c) => c.slug === courseSlug);
  const course = courses[index];
  const at = course?.lessons.findIndex((l) => l.slug === lessonSlug) ?? -1;
  if (!course || at < 0) notFound();
  return { course, index, at, title: course.lessons[at]! };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await find(params);
  if (!found) return { title: "Academy" };
  return { title: found.title.title, description: `A free lesson from “${found.course.title}”. ${found.course.summary}` };
}

export default function PublicLessonPage({ params }: Props) {
  return (
    <div className="mx-auto min-h-[60vh] max-w-3xl px-5 pb-20 pt-8 lg:px-8">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-frost" />}>
        <Lesson params={params} />
      </Suspense>
    </div>
  );
}

const button = "inline-flex h-13 items-center rounded-full px-7 text-lg font-semibold";

async function Lesson({ params }: Pick<Props, "params">) {
  const found = await find(params);
  const failed = <p className="py-20 text-center text-lg text-slate-ink">We couldn’t load this lesson. Refresh the page to try again.</p>;
  if (!found) return failed;
  const { course, index, at, title } = found;
  const lesson = at === 0 ? await getFreeLesson(course.slug, title.slug) : null;
  if (at === 0 && !lesson) return failed;
  // After the open lesson they go on to the second one; from a locked one, to that lesson
  const goal = at === 0 ? course.lessons[1] : title;
  const path = goal ? publicLessonPath(course.slug, goal.slug) : publicCoursePath(course.slug);
  return (
    <article className="space-y-8">
      <header>
        <p className="text-sm"><Link href={publicCoursePath(course.slug)} className="font-semibold text-brand">← {course.title}</Link></p>
        <p className="mt-6 text-slate-ink">Lesson {at + 1} of {course.lessons.length}, {title.minutes} min</p>
        <h1 className="mt-2 text-balance font-headline text-[2.6rem] leading-[1.02] text-night [overflow-wrap:anywhere] sm:text-6xl">{title.title}</h1>
      </header>
      {lesson && <LessonContent lesson={lesson} />}
      <section className="flex items-center gap-6 rounded-3xl bg-night p-6 text-white dark:bg-forest sm:gap-9 sm:p-9">
        <div className="min-w-0 flex-1">
          <h2 className="font-headline text-3xl leading-tight [overflow-wrap:anywhere] sm:text-4xl">{!goal ? "Keep your place" : at === 0 ? `Next: ${goal.title}` : "This lesson is free too"}</h2>
          <p className="mt-3 leading-relaxed text-white/80">Create a free account to open {goal ? "the rest of the course" : "more lessons"}, save your place and take the next step when you’re ready to sell.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href={thenOpen("/signup", path)} className={`${button} bg-snow text-coal hover:bg-white/90`}>{goal ? "Carry on for free" : "Create an account"}</Link>
            <Link href={thenOpen("/login", path)} className="font-semibold text-white/85 hover:text-white">Log in</Link>
          </div>
          {at > 0 && <p className="mt-5 text-sm text-white/70">Not sure yet? <Link href={publicLessonPath(course.slug, course.lessons[0]!.slug)} className="font-semibold text-white underline underline-offset-4">Read the first lesson</Link> without an account.</p>}
        </div>
        <CourseCover index={index} title={course.title} className="hidden w-40 shrink-0 rotate-3 sm:block" />
      </section>
    </article>
  );
}
