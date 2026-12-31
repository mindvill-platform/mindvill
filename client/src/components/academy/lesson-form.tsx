"use client";

import { useActionState, useState, type ReactNode } from "react";
import { LessonBody } from "./lesson-body";

export const control = "block w-full rounded-xl border border-sand bg-white px-3 py-2 text-base focus:outline-2 focus:outline-accent sm:text-sm";
export const primary = "inline-flex h-10 items-center rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50";

export function Label({ title, hint, errors, children }: { title: string; hint?: string; errors?: string[]; children: ReactNode }) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-semibold">{title}</span>
      {hint && <span className="block text-xs text-dust">{hint}</span>}
      {children}
      {errors?.[0] && <span role="alert" className="block text-clay">{errors[0]}</span>}
    </label>
  );
}

export function Status({ state }: { state: LessonFormState }) {
  if (state.error) return <p role="alert" className="rounded-xl bg-clay/10 p-3 text-sm text-clay">{state.error}</p>;
  if (state.ok) return <p role="status" className="rounded-xl bg-leaf/10 p-3 text-sm text-leaf">Saved.</p>;
  return null;
}

export const Published = ({ on, noun, from }: { on: boolean; noun: string; from: string }) => (
  <label className="flex items-center gap-2 text-sm">
    <input type="checkbox" name="published" value="1" defaultChecked={on} className="h-4 w-4 accent-forest" />
    Published (untick to hide this {noun} from {from})
  </label>
);

export type LessonFormState = { ok?: number; error?: string; fieldErrors?: Record<string, string[]>; values?: Record<string, string> };
export type EditableLesson = { title: string; chapter: string | null; body: string; videoUrl: string | null; quiz: string; publishedAt: string | null };

const format = (link: string) => `## A heading
Text, with **bold** and [a link](${link}).

- a bullet
1. a numbered step

Example: shown in a box
Tip: shown in a grey box
Try it: shown in a blue box`;

/** Writing a lesson, with a live preview. Used for the Academy and for creators' courses. */
export function LessonForm({ action: save, lesson, readers, videoHint, link, extra, startPublished = false }: {
  action: (prev: LessonFormState, form: FormData) => Promise<LessonFormState>;
  lesson: EditableLesson | null;
  /** Who can open it: "students" */
  readers: string;
  videoHint: string;
  /** An example link for the formatting help */
  link: string;
  /** More options, above the save button */
  extra?: (values: Record<string, string> | undefined, errors: Record<string, string[]> | undefined) => ReactNode;
  /** A new lesson starts with "Published" ticked */
  startPublished?: boolean;
}) {
  const [state, action, pending] = useActionState<LessonFormState, FormData>(save, {});
  const [body, setBody] = useState(lesson?.body ?? "");
  const v = state.values;
  const e = state.fieldErrors;
  return (
    <form action={action} className="space-y-5">
      <Status state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Label title="Lesson title" errors={e?.title}>
          <input name="title" required maxLength={120} defaultValue={v?.title ?? lesson?.title} className={control} />
        </Label>
        <Label title="Chapter (optional)" errors={e?.chapter}>
          <input name="chapter" maxLength={80} defaultValue={v?.chapter ?? lesson?.chapter ?? ""} placeholder="Lessons in a row with the same chapter are grouped" className={control} />
        </Label>
      </div>
      <Label title="Video (optional)" hint={videoHint} errors={e?.video}>
        <input name="video" inputMode="url" defaultValue={v?.video ?? lesson?.videoUrl ?? ""} placeholder="https://…" className={control} />
      </Label>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          <Label title="Lesson" hint="Keep it short: one idea, one example, one thing to try" errors={e?.body}>
            <textarea name="body" rows={20} maxLength={50000} value={body} onChange={(ev) => setBody(ev.target.value)} className={`${control} font-mono text-sm`} />
          </Label>
          <details className="text-sm">
            <summary className="cursor-pointer font-semibold text-accent">How to format it</summary>
            <p className="mt-2 text-dust">Leave an empty line between paragraphs and around each box.</p>
            <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-sand/40 p-3 text-xs">{format(link)}</pre>
          </details>
        </div>
        <div className="min-w-0">
          <p className="mb-2 text-sm font-semibold">Preview</p>
          <div className="min-h-40 rounded-xl border border-sand bg-cream p-5">{body.trim() ? <LessonBody text={body} /> : <p className="text-sm text-dust">What you write shows here.</p>}</div>
        </div>
      </div>
      <Label title="Quiz (optional)" hint="* marks the right answer, - a wrong one, = says why. Leave an empty line between questions." errors={e?.quiz}>
        <textarea name="quiz" rows={8} maxLength={10000} defaultValue={v?.quiz ?? lesson?.quiz ?? ""}
          placeholder={"What should a service page always say?\n* What’s included and how long it takes\n- Your life story\n= People pay faster when it’s clear."} className={`${control} font-mono text-sm`} />
      </Label>
      <Published on={v ? v.published === "1" : lesson ? Boolean(lesson.publishedAt) : startPublished} noun="lesson" from={readers} />
      {extra?.(v, e)}
      <button type="submit" disabled={pending} className={primary}>{pending ? "Saving…" : "Save lesson"}</button>
    </form>
  );
}

