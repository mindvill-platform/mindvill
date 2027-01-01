import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CoverArt } from "@/components/academy/cover";
import { ArrowIcon, LayersIcon, PeopleIcon, PlusIcon } from "@/components/dashboard/icons";
import { PageWorking } from "@/components/ui/working";
import type { ProductSummary } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getOwnCommunity } from "@/lib/community";
import { accessLabel } from "@/lib/course-access";
import { getMyProducts, getMyStore, getProPlan, getTeaching } from "@/lib/data";
import { card, primary, secondary } from "@/lib/looks";
import { CourseNotice } from "../products/course-notice";
import { StatusBadge } from "../products/status-badge";
import { CoursePitch } from "./course-pitch";

export const metadata: Metadata = { title: "Courses" };

export default function CoursesPage() {
  return (
    <Suspense fallback={<PageWorking className="h-96" />}>
      <Courses />
    </Suspense>
  );
}

async function Courses() {
  await getCurrentUser();
  const [store, teaching, pro] = await Promise.all([getMyStore(), getTeaching(), getProPlan()]);
  const courses = store ? (await getMyProducts()).filter((p) => p.kind === "course") : [];
  if (!teaching.allowed && !courses.length) return <CoursePitch open={Boolean(pro?.open)} ended={teaching.until !== null} />;
  if (!store) {
    return (
      <section className={`${card} p-8 text-center`}>
        <h1 className="font-display text-2xl font-medium">Create your store first</h1>
        <p className="mx-auto mt-2 max-w-md text-dust">Your courses live in your store. It takes a minute, and then you can start teaching.</p>
        <Link href="/dashboard/store/new" className={`${primary} mt-5`}>Create your store</Link>
      </section>
    );
  }
  const community = (await getOwnCommunity())?.community;
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[1.9rem] font-medium leading-tight tracking-tight sm:text-[2.2rem]">Courses</h1>
          <p className="mt-1.5 max-w-xl text-dust">Teach what you know. You choose who can open each one.</p>
        </div>
        {teaching.allowed && courses.length > 0 && <Link href="/dashboard/courses/new" className={primary}><PlusIcon width={17} height={17} /> New course</Link>}
      </div>
      <CourseNotice />
      {courses.length === 0 ? (
        <First />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {courses.map((c, i) => <li key={c.id} className="flex"><CourseCard course={c} index={i} /></li>)}
        </ul>
      )}
      <Link href="/dashboard/community" className={`${card} group flex items-center gap-4 p-5 hover:border-accent/50`}>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent"><PeopleIcon /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{community ? community.name : "Start a community"}</span>
          <span className="mt-0.5 block text-sm text-dust">{community ? "Your courses show up in its classroom." : "Give your students one place to talk, ask questions and learn together."}</span>
        </span>
        <ArrowIcon width={18} height={18} className="shrink-0 text-dust transition-transform group-hover:translate-x-1" />
      </Link>
    </div>
  );
}

function CourseCard({ course: c, index }: { course: ProductSummary; index: number }) {
  return (
    <Link href={`/dashboard/courses/${c.id}`} className={`${card} group flex w-full flex-col overflow-hidden transition-[border-color,box-shadow] hover:border-accent/50 hover:shadow-[0_18px_36px_-26px_rgba(0,0,0,.5)]`}>
      <span className="relative block aspect-[16/9] overflow-hidden bg-sand">
        {c.coverImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.coverImageUrl} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        ) : <CoverArt index={index} className="h-full w-full" />}
      </span>
      <span className="flex flex-1 flex-col p-4 sm:p-5">
        <span className="line-clamp-2 text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{c.title}</span>
        <span className="mt-1 text-sm text-dust">{c.courseAccess && accessLabel(c.courseAccess, c.price)}</span>
        <span className="mt-4 flex items-center justify-between gap-3 text-sm text-dust">
          <span className="flex items-center gap-1.5"><LayersIcon width={16} height={16} />{c.lessonCount} {c.lessonCount === 1 ? "page" : "pages"} live</span>
          <StatusBadge status={c.status} blocked={!!c.blockedAt} />
        </span>
      </span>
    </Link>
  );
}

const STEPS = [
  { title: "Name it", text: "Add a short description and a cover, and choose who can open it." },
  { title: "Fill it", text: "Group your pages into modules and chapters, with text, video, files and quizzes." },
  { title: "Publish it", text: "It goes to your store, the Academy and your community’s classroom." },
];

function First() {
  return (
    <section className="overflow-hidden rounded-3xl bg-night text-white dark:bg-forest">
      <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-[1fr_16rem] lg:items-center">
        <div>
          <h2 className="font-headline text-4xl leading-[1.02] sm:text-5xl">What could you teach someone this week?</h2>
          <ol className="mt-7 grid gap-5 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="grid h-8 w-8 place-items-center rounded-full bg-white/12 text-sm font-semibold">{i + 1}</span>
                <p className="mt-3 font-semibold">{s.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-white/75">{s.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/dashboard/courses/new" className={primary}><PlusIcon width={17} height={17} /> Create your first course</Link>
            <Link href="/dashboard/academy" className={`${secondary} border-white/25 bg-transparent text-white hover:bg-white/10`}>See how the Academy looks</Link>
          </div>
        </div>
        <CoverArt index={2} className="hidden h-72 w-full rounded-2xl lg:block" />
      </div>
    </section>
  );
}
