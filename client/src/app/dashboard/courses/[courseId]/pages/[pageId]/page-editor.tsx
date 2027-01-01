"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { LessonContent } from "@/components/academy/lesson-page";
import { TextEditor } from "@/components/academy/text-editor";
import { ChevronIcon } from "@/components/dashboard/icons";
import type { CourseModule, OwnLesson } from "@/lib/api";
import type { CourseAccess } from "@/lib/course-access";
import { card, input, primary, problem, secondary } from "@/lib/looks";
import { useAct } from "@/lib/use-act";
import { savePageAction, type PageInput } from "../../../actions";
import { QuizBuilder } from "./quiz-builder";
import { fromQuestions, toQuestions, toText } from "./quiz-text";

export function PageEditor({ course, page, modules, chapters, access }: { course: string; page: OwnLesson; modules: CourseModule[]; chapters: string[]; access: CourseAccess }) {
  const id = useId();
  const [saved, setSaved] = useState<PageInput>({
    title: page.title, chapter: page.chapter, moduleId: page.moduleId, video: (page.videoUrl ?? "").replace("https://www.youtube-nocookie.com/embed/", "https://youtu.be/"), body: page.body, quiz: page.quiz, published: Boolean(page.publishedAt), freePreview: page.freePreview,
  });
  const [draft, setDraft] = useState(saved);
  const [quiz, setQuiz] = useState(() => fromQuestions(page.quiz));
  const [preview, setPreview] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const { pending, error, fields, run } = useAct();
  const set = (changes: Partial<PageInput>) => { setJustSaved(false); setDraft((d) => ({ ...d, ...changes })); };
  const now: PageInput = { ...draft, quiz: toText(quiz) };
  const changed = JSON.stringify({ ...now, quiz: "" }) !== JSON.stringify({ ...saved, quiz: "" }) || now.quiz !== toText(fromQuestions(saved.quiz));

  // Closing the tab with something unsaved asks first
  useEffect(() => {
    if (!changed) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [changed]);

  const save = (published: boolean) => {
    const input = { ...now, published };
    run(() => savePageAction(course, page.id, input), () => { setSaved(input); setDraft(input); setJustSaved(true); });
  };
  const wrong = (field: string) => fields[field]?.[0] && <p role="alert" className="text-sm text-clay">{fields[field][0]}</p>;

  return (
    <form noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); save(draft.published); }} className="space-y-6">
      <div className={`${card} space-y-5 p-5 sm:p-6`}>
        <div className="space-y-1.5">
          <label htmlFor={`${id}-title`} className="sr-only">Page name</label>
          <input id={`${id}-title`} maxLength={120} value={draft.title} onChange={(e) => set({ title: e.target.value })} placeholder="Name this page" aria-invalid={Boolean(fields.title) || undefined}
            className="w-full bg-transparent text-2xl font-semibold leading-tight tracking-tight outline-none placeholder:text-dust/60 focus-visible:underline focus-visible:decoration-accent focus-visible:decoration-2 focus-visible:underline-offset-8 sm:text-3xl" />
          {wrong("title")}
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${id}-video`} className="block text-sm font-semibold">Video <span className="font-normal text-dust">(optional)</span></label>
          <input id={`${id}-video`} inputMode="url" value={draft.video} onChange={(e) => set({ video: e.target.value })} placeholder="Paste a YouTube, Vimeo, Bunny or Cloudflare Stream link" aria-invalid={Boolean(fields.video) || undefined} className={input} />
          {wrong("video") || (/youtu/.test(draft.video) && access !== "open" && <p className="text-sm text-dust">Anyone who has an unlisted YouTube link can watch it. For a paid course, Vimeo or Bunny is safer.</p>)}
        </div>

        <div>
          <div role="group" aria-label="Write or preview" className="mb-3 inline-flex rounded-full bg-sand/50 p-1 text-sm font-semibold">
            {[false, true].map((p) => <button key={String(p)} type="button" aria-pressed={preview === p} onClick={() => setPreview(p)} className={`h-9 rounded-full px-5 ${preview === p ? "bg-paper text-ink shadow-sm" : "text-dust"}`}>{p ? "Preview" : "Write"}</button>)}
          </div>
          {preview ? (
            <div className="min-h-64 space-y-7 rounded-xl border border-sand p-5 sm:p-7">
              <p className="font-display text-3xl font-medium leading-tight [overflow-wrap:anywhere]">{draft.title}</p>
              {/* A video link is only turned into a player once it's saved */}
              <LessonContent lesson={{ id: page.id, title: draft.title, body: draft.body, videoUrl: draft.video === saved.video ? page.videoUrl : null, quiz: toQuestions(quiz) }} />
              {draft.video && draft.video !== saved.video && <p className="rounded-xl bg-sand/40 p-3 text-sm text-dust">Your video shows here once you save.</p>}
              {!draft.body && !draft.video && <p className="text-dust">What you write shows here.</p>}
            </div>
          ) : <TextEditor label="Page text" value={draft.body} onChange={(body) => set({ body })} />}
          {wrong("body")}
        </div>
      </div>

      <QuizBuilder questions={quiz} onChange={(q) => { setJustSaved(false); setQuiz(q); }} error={fields.quiz?.[0]} />

      <details className={`${card} group`}>
        <summary className="flex cursor-pointer list-none items-center justify-between p-5 font-semibold sm:px-6 [&::-webkit-details-marker]:hidden">Where it sits and who can preview it<ChevronIcon className="text-dust transition-transform group-open:rotate-180" /></summary>
        <div className="grid gap-4 px-5 pb-6 sm:grid-cols-2 sm:px-6">
          {modules.length > 0 && (
            <label className="space-y-1.5 text-sm font-semibold">Module
              <select value={draft.moduleId ?? ""} onChange={(e) => set({ moduleId: e.target.value || null })} className={`${input} font-normal`}>
                <option value="">None, at the top</option>
                {modules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
              </select>
            </label>
          )}
          <label className="space-y-1.5 text-sm font-semibold">Chapter
            <input value={draft.chapter ?? ""} maxLength={80} list={`${id}-chapters`} onChange={(e) => set({ chapter: e.target.value || null })} placeholder="None" className={`${input} font-normal`} />
            <datalist id={`${id}-chapters`}>{chapters.map((c) => <option key={c} value={c} />)}</datalist>
          </label>
          {access !== "open" && (
            <label className="flex items-start gap-3 sm:col-span-2">
              <input type="checkbox" checked={draft.freePreview} onChange={(e) => set({ freePreview: e.target.checked })} className="mt-1 h-4 w-4 accent-forest" />
              <span><span className="block font-semibold">Free preview</span><span className="text-sm text-dust">Anyone can read this page before they get the course.</span></span>
            </label>
          )}
        </div>
      </details>

      <div className="sticky bottom-24 z-10 flex flex-wrap items-center gap-3 rounded-2xl border border-sand bg-paper/95 p-3 shadow-[0_12px_30px_-18px_rgba(0,0,0,.45)] backdrop-blur lg:bottom-4">
        {saved.published ? (
          <>
            <button type="submit" disabled={pending || !changed} className={primary}>{pending ? "Saving…" : "Save changes"}</button>
            <button type="button" disabled={pending} onClick={() => save(false)} className="h-10 px-2 text-sm font-semibold text-dust hover:text-ink">Hide from students</button>
          </>
        ) : (
          <>
            <button type="button" disabled={pending} onClick={() => save(true)} className={primary}>{pending ? "Saving…" : "Save and show to students"}</button>
            <button type="submit" disabled={pending || !changed} className={secondary}>Save, keep hidden</button>
          </>
        )}
        <p role="status" className="text-sm text-dust">{changed ? "Not saved yet" : justSaved ? <span className="font-semibold text-leaf">Saved{saved.published ? ". Students can see it" : ""}</span> : saved.published ? "Students can see this page" : "Hidden from students"}</p>
        {error && <p role="alert" className={`${problem} w-full`}>{Object.keys(fields).length ? `Fix this first: ${error}` : error}</p>}
      </div>
    </form>
  );
}
