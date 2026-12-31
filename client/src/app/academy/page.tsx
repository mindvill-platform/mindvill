import type { Metadata } from "next";
import Link from "next/link";
import { CoverFan } from "@/components/academy/cover";
import { CreatorCourses } from "@/components/academy/creator-courses";
import { CourseShelf } from "@/components/academy/outline";
import { getPublicAcademy, publicCoursePath, thenOpen } from "@/lib/academy";
import { brand } from "@/lib/brand";

const description = "Free short courses for people in Nigeria and across Africa who want to earn from what they know. Read the first lesson of any course without an account.";
export const metadata: Metadata = { title: "Academy: free courses", description, openGraph: { title: `${brand.name} Academy`, description } };

const cta = "inline-flex h-14 items-center rounded-full px-8 text-lg font-semibold transition-colors";

export default async function PublicAcademy() {
  const academy = await getPublicAcademy();
  const courses = academy?.courses;
  const creators = academy?.creators ?? [];
  return (
    <>
      <div className="bg-frost">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 sm:py-20 lg:grid-cols-[1.15fr_1fr] lg:px-8">
          <div className="animate-rise">
            <h1 className="text-balance font-headline text-[3.2rem] leading-[0.96] text-night sm:text-7xl">Learn a skill people pay for.</h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-ink">Short, free courses in plain words, made for people earning online in Nigeria and across Africa. Then sell what you make from your own {brand.name} store.</p>
            {Boolean(courses?.length) && (
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
                <Link href={thenOpen("/signup")} className={`${cta} bg-brand text-white hover:bg-brand-dark`}>Start learning free</Link>
                <p className="text-slate-ink">The first lesson of every course is open.<br />The rest need a free account.</p>
              </div>
            )}
          </div>
          {courses && courses.length > 0 && <CoverFan courses={courses.map((c, index) => ({ index, title: c.title }))} className="mx-auto w-full max-w-sm lg:max-w-none" />}
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-5 py-16 lg:px-8 lg:py-20">
        {courses?.length ? (
          <CourseShelf courses={courses} href={(c) => publicCoursePath(c.slug)} />
        ) : creators.length > 0 ? null : (
          <p className="rounded-2xl border border-dashed border-ice p-10 text-center text-lg text-slate-ink">{courses ? "The first courses are on their way." : "We couldn’t load the courses. Refresh the page to try again."}</p>
        )}
        {creators.length > 0 && (
          <section className={courses?.length ? "mt-16" : ""}>
            <h2 className="font-headline text-4xl leading-tight text-night sm:text-5xl">Learn from creators</h2>
            <p className="mb-7 mt-2 max-w-xl text-lg text-slate-ink">Courses by people who do the work. Some are free, some have a price, and some come with a community.</p>
            <CreatorCourses courses={creators} inside={false} />
          </section>
        )}
      </div>
    </>
  );
}
