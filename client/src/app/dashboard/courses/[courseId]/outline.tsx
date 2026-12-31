"use client";

import Link from "next/link";
import { useRouter, useSelectedLayoutSegments } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { BookIcon, ChevronIcon, EyeOffIcon, PencilIcon, PlayIcon, PlusIcon, TrashIcon } from "@/components/dashboard/icons";
import { Menu, menuItem } from "@/components/ui/menu";
import { Confirm } from "@/components/ui/sheet";
import type { CourseModule, OwnLessonTitle } from "@/lib/api";
import { card, input, primary, problem } from "@/lib/looks";
import { useAct } from "@/lib/use-act";
import {
  addModuleAction, addPageAction, deleteModuleAction, deletePageAction, moveChapterAction, moveModuleAction, movePageAction, renameChapterAction, renameModuleAction, type Chapter,
} from "../actions";

/** What's being typed right now, and where in the outline its box shows */
type Typing =
  | { kind: "module" }
  | { kind: "page"; moduleId: string | null; chapter: string | null }
  | { kind: "chapter"; moduleId: string | null }
  | { kind: "rename-module"; id: string; was: string }
  | { kind: "rename-chapter"; chapter: Chapter };
type Asking = { title: string; text: string; action: string; yes: () => Promise<import("@/lib/act").Result> };

/** Pages in a row with the same chapter belong together; the API keeps them that way */
function chapters(pages: OwnLessonTitle[]) {
  const out: { chapter: string | null; pages: OwnLessonTitle[] }[] = [];
  for (const p of pages) {
    const last = out.at(-1);
    if (last && last.chapter === p.chapter) last.pages.push(p);
    else out.push({ chapter: p.chapter, pages: [p] });
  }
  return out;
}

export function Outline({ course, modules, pages, canEdit }: { course: string; modules: CourseModule[]; pages: OwnLessonTitle[]; canEdit: boolean }) {
  const router = useRouter();
  const [segment, open] = useSelectedLayoutSegments();
  const current = segment === "pages" ? open : undefined;
  const [typing, setTyping] = useState<Typing | null>(null);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [shut, setShut] = useState<Record<string, boolean>>({});
  const { pending, error, run, setError } = useAct();
  const done = () => setTyping(null);
  const start = (next: Typing) => { setError(null); setTyping(next); };

  const newPage = (moduleId: string | null, chapter: string | null, title: string) =>
    run(() => addPageAction(course, title, { moduleId, chapter }), ({ id }) => { done(); router.push(`/dashboard/courses/${course}/pages/${id}`); });

  const box = (label: string, placeholder: string, save: (text: string) => void, was = "") => (
    <NameBox key={label} label={label} placeholder={placeholder} was={was} pending={pending} error={error} onSave={save} onClose={() => { setError(null); done(); }} />
  );

  const page = (p: OwnLessonTitle, first: boolean, last: boolean) => (
    <li key={p.id} className={`group/page flex items-center rounded-xl ${p.id === current ? "bg-accent/10" : "hover:bg-sand/40"}`}>
      <Link href={`/dashboard/courses/${course}/pages/${p.id}`} aria-current={p.id === current ? "page" : undefined} className={`flex min-h-10 min-w-0 flex-1 items-center gap-2.5 rounded-xl py-1.5 pl-3 text-[0.94rem] ${p.id === current ? "font-semibold text-accent" : ""}`}>
        {p.hasVideo ? <PlayIcon width={15} height={15} className="shrink-0 text-dust" /> : <BookIcon width={15} height={15} className="shrink-0 text-dust" />}
        <span className="min-w-0 flex-1 leading-snug [overflow-wrap:anywhere]">{p.title}</span>
        {!p.publishedAt && <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-dust"><EyeOffIcon width={14} height={14} /> Hidden</span>}
        {p.freePreview && p.publishedAt && <span className="shrink-0 rounded-md bg-leaf/12 px-1.5 text-xs font-semibold text-leaf">Preview</span>}
      </Link>
      {canEdit && (
        <Menu label={`Options for ${p.title}`}>
          <Move first={first} last={last} go={(d) => run(() => movePageAction(course, p.id, d))} />
          <button type="button" className={`${menuItem} text-clay`} onClick={() => setAsking({ title: `Delete “${p.title}”?`, text: "The page and its files go for good.", action: "Delete page", yes: () => deletePageAction(course, p.id, p.id === current) })}><TrashIcon width={16} height={16} /> Delete</button>
        </Menu>
      )}
    </li>
  );

  const part = (moduleId: string | null) => {
    const inside = pages.filter((p) => p.moduleId === moduleId);
    const groups = chapters(inside);
    return (
      <>
        <ul className="space-y-0.5">
          {groups.map((g, i) => {
            if (!g.chapter) return g.pages.map((p, n) => page(p, i === 0 && n === 0, i === groups.length - 1 && n === g.pages.length - 1));
            const chapter: Chapter = { moduleId, chapter: g.chapter };
            const renaming = typing?.kind === "rename-chapter" && typing.chapter.moduleId === moduleId && typing.chapter.chapter === g.chapter;
            return (
              <li key={`${g.chapter}-${i}`} className="pt-2">
                {renaming ? box("Chapter name", "Chapter name", (text) => run(() => renameChapterAction(course, chapter, text), done), g.chapter) : (
                  <div className="flex items-center gap-1 pl-3">
                    <p className="min-w-0 flex-1 text-sm font-semibold text-dust [overflow-wrap:anywhere]">{g.chapter}</p>
                    {canEdit && (
                      <Menu label={`Options for the chapter ${g.chapter}`}>
                        <button type="button" className={menuItem} onClick={() => start({ kind: "page", moduleId, chapter: g.chapter })}><PlusIcon width={16} height={16} /> Add a page</button>
                        <button type="button" className={menuItem} onClick={() => start({ kind: "rename-chapter", chapter })}><PencilIcon width={16} height={16} /> Rename</button>
                        <Move first={i === 0} last={i === groups.length - 1} go={(d) => run(() => moveChapterAction(course, chapter, d))} />
                        <button type="button" className={menuItem} onClick={() => run(() => renameChapterAction(course, chapter, null))}><TrashIcon width={16} height={16} /> Remove chapter, keep pages</button>
                      </Menu>
                    )}
                  </div>
                )}
                <ul className="ml-3 space-y-0.5 border-l border-sand pl-1">{g.pages.map((p, n) => page(p, n === 0, n === g.pages.length - 1))}</ul>
                {typing?.kind === "page" && typing.moduleId === moduleId && typing.chapter === g.chapter && box("Page name", "What is this page about?", (text) => newPage(moduleId, g.chapter, text))}
              </li>
            );
          })}
        </ul>
        {typing?.kind === "page" && typing.moduleId === moduleId && typing.chapter === null && box("Page name", "What is this page about?", (text) => newPage(moduleId, null, text))}
        {typing?.kind === "chapter" && typing.moduleId === moduleId && box("Chapter name", "Chapter name, such as Week 1", (text) => start({ kind: "page", moduleId, chapter: text }))}
        {/* A chapter that's just been named has no page yet, so it isn't in the list above */}
        {typing?.kind === "page" && typing.moduleId === moduleId && typing.chapter !== null && !groups.some((g) => g.chapter === typing.chapter) && (
          <div className="pt-2"><p className="pl-3 text-sm font-semibold text-dust">{typing.chapter}</p>{box("Name its first page", "What is the first page about?", (text) => newPage(moduleId, typing.chapter, text))}</div>
        )}
        {canEdit && !typing && (
          <div className="flex gap-1 pt-1">
            <Add onClick={() => start({ kind: "page", moduleId, chapter: null })}>Page</Add>
            <Add onClick={() => start({ kind: "chapter", moduleId })}>Chapter</Add>
          </div>
        )}
      </>
    );
  };

  const loose = pages.some((p) => p.moduleId === null) || (typing !== null && "moduleId" in typing && typing.moduleId === null);
  const shown = pages.filter((p) => p.publishedAt).length;
  return (
    <nav aria-label="Course outline" className={`${card} p-3 ${pending ? "opacity-70 transition-opacity" : ""}`}>
      <div className="flex items-baseline justify-between px-2 pb-2 pt-1">
        <h2 className="font-semibold">What’s inside</h2>
        <p className="text-sm text-dust">{shown} of {pages.length} live</p>
      </div>
      {error && !typing && !asking && <p role="alert" className={`${problem} mb-2`}>{error}</p>}

      {!modules.length && !pages.length && !typing && (
        <div className="rounded-xl bg-sand/30 p-4 text-sm leading-relaxed">
          <p className="font-semibold">Start with a module or a page</p>
          <p className="mt-1 text-dust">A module is a big part of the course, such as “Getting started”. Pages are what students read and watch. Short course? You can skip modules.</p>
        </div>
      )}
      {loose && <div className="pb-2">{part(null)}</div>}

      <ol className="space-y-1.5">
        {modules.map((m, i) => {
          const closed = shut[m.id];
          return (
            <li key={m.id} className="rounded-xl border border-sand p-1.5">
              {typing?.kind === "rename-module" && typing.id === m.id ? box("Module name", "Module name", (text) => run(() => renameModuleAction(course, m.id, text), done), m.title) : (
                <div className="flex items-center">
                  <button type="button" aria-expanded={!closed} onClick={() => setShut({ ...shut, [m.id]: !closed })} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 text-left">
                    <ChevronIcon width={17} height={17} className={`shrink-0 text-dust transition-transform ${closed ? "-rotate-90" : ""}`} />
                    <span className="min-w-0 flex-1 font-semibold leading-snug [overflow-wrap:anywhere]">{m.title}</span>
                  </button>
                  {canEdit && (
                    <Menu label={`Options for the module ${m.title}`}>
                      <button type="button" className={menuItem} onClick={() => { setShut({ ...shut, [m.id]: false }); start({ kind: "page", moduleId: m.id, chapter: null }); }}><PlusIcon width={16} height={16} /> Add a page</button>
                      <button type="button" className={menuItem} onClick={() => { setShut({ ...shut, [m.id]: false }); start({ kind: "chapter", moduleId: m.id }); }}><PlusIcon width={16} height={16} /> Add a chapter</button>
                      <button type="button" className={menuItem} onClick={() => start({ kind: "rename-module", id: m.id, was: m.title })}><PencilIcon width={16} height={16} /> Rename</button>
                      <Move first={i === 0} last={i === modules.length - 1} go={(d) => run(() => moveModuleAction(course, m.id, d))} />
                      <button type="button" className={`${menuItem} text-clay`} onClick={() => setAsking({ title: `Remove “${m.title}”?`, text: "Only the module goes. Its pages stay in the course, at the top of the outline.", action: "Remove module", yes: () => deleteModuleAction(course, m.id) })}><TrashIcon width={16} height={16} /> Remove module</button>
                    </Menu>
                  )}
                </div>
              )}
              {!closed && <div className="pb-1">{part(m.id)}</div>}
            </li>
          );
        })}
      </ol>

      {typing?.kind === "module" && box("Module name", "Module name, such as Getting started", (text) => run(() => addModuleAction(course, text), done))}
      {canEdit && !typing && (
        <div className="flex flex-wrap gap-1 pt-2">
          <Add strong onClick={() => start({ kind: "module" })}>Add a module</Add>
          {!loose && <Add onClick={() => start({ kind: "page", moduleId: null, chapter: null })}>{modules.length ? "Page outside a module" : "Add a page"}</Add>}
        </div>
      )}
      {asking && <Confirm title={asking.title} text={asking.text} action={asking.action} pending={pending} error={error} onYes={() => run(asking.yes, () => setAsking(null))} onClose={() => { setError(null); setAsking(null); }} />}
    </nav>
  );
}

function Move({ first, last, go }: { first: boolean; last: boolean; go: (direction: "up" | "down") => void }) {
  return (
    <>
      <button type="button" disabled={first} className={menuItem} onClick={() => go("up")}><ChevronIcon width={16} height={16} className="rotate-180" /> Move up</button>
      <button type="button" disabled={last} className={menuItem} onClick={() => go("down")}><ChevronIcon width={16} height={16} /> Move down</button>
    </>
  );
}

function Add({ strong = false, onClick, children }: { strong?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ${strong ? "bg-accent/10 text-accent hover:bg-accent/16" : "text-dust hover:bg-sand/50 hover:text-ink"}`}>
      <PlusIcon width={15} height={15} /> {children}
    </button>
  );
}

function NameBox({ label, placeholder, was, pending, error, onSave, onClose }: { label: string; placeholder: string; was: string; pending: boolean; error: string | null; onSave: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState(was);
  function submit(e: FormEvent) {
    e.preventDefault();
    if (text.trim()) onSave(text.trim());
  }
  return (
    <form onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && onClose()} className="my-1.5 space-y-2 rounded-xl bg-sand/30 p-2">
      <input autoFocus aria-label={label} value={text} maxLength={80} onChange={(e) => setText(e.target.value)} placeholder={placeholder} className={input} />
      {error && <p role="alert" className="px-1 text-sm text-clay">{error}</p>}
      <div className="flex gap-1.5">
        <button type="submit" disabled={pending || !text.trim()} className={`${primary} h-9 px-4`}>{pending ? "Saving…" : was ? "Save" : "Add"}</button>
        <button type="button" disabled={pending} onClick={onClose} className="h-9 rounded-full px-3 text-sm font-semibold text-dust hover:text-ink">Cancel</button>
      </div>
    </form>
  );
}
