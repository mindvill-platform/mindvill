import type { ReactNode } from "react";
import Link from "next/link";
import { BookIcon, CheckIcon, ChevronIcon, LockIcon, PlayIcon } from "@/components/dashboard/icons";
import type { LessonTitle } from "@/lib/api";

/** Things next to each other with the same name, as one group */
function runs<T>(items: T[], name: (item: T) => string | null) {
  const out: { name: string | null; items: T[] }[] = [];
  for (const item of items) {
    const last = out.at(-1);
    if (last && last.name === name(item)) last.items.push(item);
    else out.push({ name: name(item), items: [item] });
  }
  return out;
}
export const byModule = <T extends { module: string | null }>(pages: T[]) => runs(pages, (p) => p.module);
export const byChapter = <T extends { chapter: string | null }>(pages: T[]) => runs(pages, (p) => p.chapter);

type MapPage = LessonTitle & { done?: boolean };
const pagesText = (n: number) => `${n} ${n === 1 ? "page" : "pages"}`;

/**
 * Everything in a creator's course: modules that open and close, with their chapters and pages.
 * href: null for a page this person can't open yet, which shows a lock.
 */
export function CourseMap({ pages, href, current, note }: { pages: MapPage[]; href: (page: MapPage) => string | null; current?: string; note?: (page: MapPage) => ReactNode }) {
  const row = (p: MapPage) => {
    const to = href(p);
    const Icon = p.done ? CheckIcon : p.hasVideo ? PlayIcon : BookIcon;
    const inside = (
      <>
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${p.done ? "bg-brand text-white" : "bg-accent/10 text-accent"}`}><Icon width={17} height={17} /></span>
        <span className="min-w-0 flex-1 leading-snug [overflow-wrap:anywhere]">{p.title}{p.done && <span className="sr-only"> (done)</span>}{p.hasVideo && <span className="sr-only"> (has a video)</span>}</span>
        {note?.(p)}
        {!to && <LockIcon width={16} height={16} role="img" aria-hidden={false} aria-label="Locked" className="shrink-0 text-dust" />}
      </>
    );
    const look = "flex min-h-13 items-center gap-3 rounded-xl px-3 py-2";
    return <li key={p.id}>{to ? <Link href={to} aria-current={p.id === current ? "step" : undefined} className={`${look} font-medium hover:bg-sand/40 aria-[current]:bg-accent/8`}>{inside}</Link> : <span className={`${look} text-dust`}>{inside}</span>}</li>;
  };
  const list = (own: MapPage[]) => (
    <div className="p-2">
      {byChapter(own).map((c, i) => (
        <div key={i}>
          {c.name && <p className="px-3 pb-1 pt-3 text-sm font-semibold text-dust [overflow-wrap:anywhere]">{c.name}</p>}
          <ol>{c.items.map(row)}</ol>
        </div>
      ))}
    </div>
  );
  const modules = byModule(pages);
  // The one they're in is open, and the first when they haven't started
  const start = Math.max(modules.findIndex((m) => m.items.some((p) => p.id === current)), 0);
  return (
    <div className="space-y-3">
      {modules.map((m, i) => {
        if (!m.name) return <div key={i} className="rounded-2xl border border-sand bg-paper">{list(m.items)}</div>;
        const done = m.items.filter((p) => p.done).length;
        return (
          <details key={i} open={i === start || modules.length <= 3} className="group rounded-2xl border border-sand bg-paper">
            <summary className="flex min-h-16 cursor-pointer list-none items-center gap-4 rounded-2xl px-5 py-3 hover:bg-sand/25 [&::-webkit-details-marker]:hidden">
              <h3 className="min-w-0 flex-1 text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{m.name}</h3>
              <span className="shrink-0 text-sm text-dust">{done > 0 ? `${done} of ${m.items.length} done` : pagesText(m.items.length)}</span>
              <ChevronIcon width={18} height={18} className="shrink-0 text-dust transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <div className="border-t border-sand">{list(m.items)}</div>
          </details>
        );
      })}
    </div>
  );
}

/** "3 modules · 12 pages · 4 with video" */
export function mapFacts(pages: LessonTitle[]) {
  const modules = byModule(pages).filter((m) => m.name).length;
  const videos = pages.filter((p) => p.hasVideo).length;
  return [modules > 1 && `${modules} modules`, pagesText(pages.length), videos > 0 && `${videos} with video`].filter(Boolean).join(" · ");
}
