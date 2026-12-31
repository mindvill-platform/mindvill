import { Fragment } from "react";
import Link from "next/link";
import { CheckIcon, PlayIcon } from "@/components/dashboard/icons";

/** href: null shows the title without a link */
export type ListedLesson = { key: string; title: string; module?: string | null; chapter: string | null; hasVideo: boolean; done?: boolean; href: string | null };

/** The lessons of a course, grouped under their modules and chapters. `current` is the one that's open. */
export function LessonList({ label, lessons, current }: { label: string; lessons: ListedLesson[]; current?: string }) {
  return (
    <nav aria-label={label}>
      <ol className="space-y-0.5 text-sm">
        {lessons.map((l, i) => {
          const open = l.key === current;
          const row = (
            <>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{l.title}</span>
              {l.hasVideo && <PlayIcon width={13} height={13} role="img" aria-label="Has a video" className="shrink-0 opacity-60" />}
              {l.done && <CheckIcon width={16} height={16} role="img" aria-label="Done" className={`shrink-0 ${open ? "" : "text-forest"}`} />}
            </>
          );
          const look = "flex min-h-10 items-center gap-2 rounded-xl px-3 py-2";
          return (
            <Fragment key={l.key}>
              {l.module && l.module !== lessons[i - 1]?.module && <li className="px-3 pb-1 pt-5 font-semibold [overflow-wrap:anywhere] first:pt-0">{l.module}</li>}
              {l.chapter && (l.chapter !== lessons[i - 1]?.chapter || l.module !== lessons[i - 1]?.module) && (
                <li className={`px-3 pb-1 first:pt-0 ${l.module === undefined ? "pt-4 text-xs font-semibold uppercase tracking-[0.12em] text-dust" : "pt-2.5 text-sm font-semibold text-dust"}`}>{l.chapter}</li>
              )}
              <li>
                {l.href ? (
                  <Link href={l.href} aria-current={open ? "page" : undefined} className={`${look} ${open ? "bg-forest font-semibold text-cream" : "text-ink/80 hover:bg-sand/60"}`}>
                    {row}
                  </Link>
                ) : (
                  <span className={`${look} text-dust`}>{row}</span>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
