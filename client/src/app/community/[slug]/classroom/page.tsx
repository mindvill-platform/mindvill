import type { Metadata } from "next";
import Link from "next/link";
import { CoverArt } from "@/components/academy/cover";
import { Progress } from "@/components/academy/outline";
import { LockIcon } from "@/components/dashboard/icons";
import { apiFetch } from "@/lib/api";
import { getInside, roomApi, type RoomCourse } from "@/lib/community";
import { howToGetIn } from "@/lib/course-access";
import { longDate } from "@/lib/dates";
import { studyPath } from "@/lib/learn";
import { primary } from "@/lib/looks";
import { formatNaira } from "@/lib/money";
import { productPath } from "@/lib/site";

export const metadata: Metadata = { title: "Courses", robots: { index: false } };

export default async function ClassroomPage({ params }: PageProps<"/community/[slug]/classroom">) {
  const { slug } = await params;
  const door = await getInside(slug);
  if (!door) return null;
  const { courses } = await apiFetch<{ courses: RoomCourse[] }>(roomApi(slug, "/courses"));
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Courses</h1>
      {courses.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-sand p-10 text-center">
          <p className="font-semibold">No courses yet</p>
          <p className="mt-1 text-dust">{door.owner ? "Make one and choose who can open it: every member, people at a level, or buyers." : `When ${door.store.name} adds a course, it shows here.`}</p>
          {door.owner && !door.readOnly && <Link href="/dashboard/courses/new" className={`${primary} mt-5`}>Make a course</Link>}
        </div>
      ) : (
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => {
            const finished = c.lessonCount > 0 && c.done >= c.lessonCount;
            const { verdict } = c;
            const sold = !verdict.allowed && verdict.why === "rule" && c.ways.access === "purchase";
            return (
              <li key={c.id} className="flex">
                <Link href={verdict.allowed ? studyPath(c.id, c.token) : sold ? productPath(door.store.slug, c.slug) : `/learn/${c.id}`} className="group flex w-full flex-col overflow-hidden rounded-2xl border border-sand bg-paper hover:border-accent/50">
                  <span className="relative block aspect-[16/9] overflow-hidden bg-sand">
                    {c.coverImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.coverImageUrl} alt="" loading="lazy" className={`h-full w-full object-cover ${verdict.allowed ? "" : "opacity-55 grayscale"}`} />
                    ) : <CoverArt index={c.title.length} className={`h-full w-full ${verdict.allowed ? "" : "opacity-55 grayscale"}`} />}
                    {!verdict.allowed && <span className="absolute inset-0 grid place-items-center"><span className="grid h-12 w-12 place-items-center rounded-full bg-black/70 text-white"><LockIcon /></span></span>}
                  </span>
                  <span className="flex flex-1 flex-col p-5">
                    <span className="text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{c.title}</span>
                    {c.description && <span className="mt-1.5 line-clamp-2 text-[0.95rem] leading-relaxed text-dust">{c.description}</span>}
                    <span className="mt-auto block pt-4 text-sm">
                      {verdict.allowed
                        ? <span className="flex items-center gap-3 font-semibold"><Progress done={c.done} total={Math.max(c.lessonCount, 1)} className="flex-1" />{finished ? "Finished" : c.done ? `${c.done} of ${c.lessonCount} done` : `${c.lessonCount} ${c.lessonCount === 1 ? "page" : "pages"}`}</span>
                        : <span className="font-semibold text-accent">{verdict.why === "closed" ? "Not taking new students" : verdict.why === "waiting" && verdict.opensAt ? `Opens on ${longDate.format(new Date(verdict.opensAt))}` : sold ? `Buy it for ${formatNaira(c.price)}` : howToGetIn(c.ways)}</span>}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
