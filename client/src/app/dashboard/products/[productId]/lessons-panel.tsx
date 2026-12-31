import Link from "next/link";
import { PlayIcon, PlusIcon } from "@/components/dashboard/icons";
import type { OwnLessonTitle } from "@/lib/api";
import { moveLessonAction } from "../lesson-actions";

/** A course's lessons, in order. Without `canEdit` it only opens them to look at. */
export function LessonsPanel({ productId, lessons, canEdit }: { productId: string; lessons: OwnLessonTitle[]; canEdit: boolean }) {
  const path = `/dashboard/products/${productId}/lessons`;
  const arrow = "grid h-9 w-9 place-items-center rounded-lg text-sm text-dust hover:bg-sand/60 hover:text-ink disabled:opacity-30";
  return (
    <div className="space-y-4">
      {lessons.length === 0 ? (
        <p className="rounded-xl border border-dashed border-sand p-6 text-center text-sm text-dust">No lessons yet. Start with a short one: what will students be able to do after it?</p>
      ) : (
        <ol className="divide-y divide-sand border-y border-sand">
          {lessons.map((l, i) => (
            <li key={l.id} className="py-2.5">
              {l.chapter && l.chapter !== lessons[i - 1]?.chapter && <p className="pb-1 pt-1.5 text-xs font-semibold text-dust">{l.chapter}</p>}
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <Link href={`${path}/${l.id}`} className="font-semibold hover:text-accent [overflow-wrap:anywhere]">
                    {i + 1}. {l.title}
                    {l.hasVideo && <PlayIcon width={14} height={14} role="img" aria-label="Has a video" className="ml-1.5 inline align-[-2px] text-accent" />}
                  </Link>
                  <p className="mt-0.5 text-sm text-dust">
                    {[!l.publishedAt && "Hidden from students", l.freePreview && "Free preview", l.hasQuiz && "Quiz", l.finished > 0 && `Finished by ${l.finished}`].filter(Boolean).join(" · ") || "Published"}
                  </p>
                </div>
                {canEdit && lessons.length > 1 && (
                  <span className="flex shrink-0">
                    <form action={moveLessonAction.bind(null, productId, l.id, "up")}><button disabled={i === 0} aria-label={`Move ${l.title} up`} className={arrow}>↑</button></form>
                    <form action={moveLessonAction.bind(null, productId, l.id, "down")}><button disabled={i === lessons.length - 1} aria-label={`Move ${l.title} down`} className={arrow}>↓</button></form>
                  </span>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
      {canEdit && (
        <Link href={`${path}/new`} className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark">
          <PlusIcon width={17} height={17} /> Add a lesson
        </Link>
      )}
    </div>
  );
}
