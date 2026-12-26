"use client";

import { useActionState, useState, useTransition } from "react";
import { LessonBody } from "@/components/academy/lesson-body";
import type { AdminLesson } from "@/lib/admin";
import { deleteAction, saveCourseAction, saveLessonAction, type FormState } from "./actions";

const control = "block w-full rounded-xl border border-sand bg-white px-3 py-2 text-base focus:outline-2 focus:outline-accent sm:text-sm";
const primary = "inline-flex h-10 items-center rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50";

function Label({ title, hint, errors, children }: { title: string; hint?: string; errors?: string[]; children: React.ReactNode }) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-semibold">{title}</span>
      {hint && <span className="block text-xs text-dust">{hint}</span>}
      {children}
      {errors?.[0] && <span role="alert" className="block text-clay">{errors[0]}</span>}
    </label>
  );
}

function Status({ state }: { state: FormState }) {
  if (state.error) return <p role="alert" className="rounded-xl bg-clay/10 p-3 text-sm text-clay">{state.error}</p>;
  if (state.ok) return <p role="status" className="rounded-xl bg-leaf/10 p-3 text-sm text-leaf">Saved.</p>;
  return null;
}

const Published = ({ on, noun }: { on: boolean; noun: string }) => (
  <label className="flex items-center gap-2 text-sm">
    <input type="checkbox" name="published" value="1" defaultChecked={on} className="h-4 w-4 accent-forest" />
    Published (untick to hide this {noun} from creators)
  </label>
);

export function CourseForm({ course, subjects }: { subjects: string[]; course: { id: string; title: string; subject: string; summary: string; publishedAt: string | null } | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveCourseAction.bind(null, course?.id ?? null), {});
  const v = state.values;
  return (
    <form key={state.ok ?? 0} action={action} className="mt-3 space-y-3">
      <Status state={state} />
      <Label title="Course title" errors={state.fieldErrors?.title}>
        <input name="title" required maxLength={120} defaultValue={v?.title ?? course?.title} placeholder="e.g. Crochet for complete beginners" className={control} />
      </Label>
      <Label title="Subject" hint="Courses with the same subject are shown together. Pick one you've used or type a new one." errors={state.fieldErrors?.subject}>
        <input name="subject" required maxLength={40} list={`subjects-${course?.id ?? "new"}`} defaultValue={v?.subject ?? course?.subject} placeholder="e.g. Marketing, Crafts, Design" className={control} />
        <datalist id={`subjects-${course?.id ?? "new"}`}>{subjects.map((s) => <option key={s} value={s} />)}</datalist>
      </Label>
      <Label title="What it teaches" hint="One sentence, shown to every creator" errors={state.fieldErrors?.summary}>
        <input name="summary" required maxLength={300} defaultValue={v?.summary ?? course?.summary} className={control} />
      </Label>
      <Published on={v ? v.published === "1" : Boolean(course?.publishedAt)} noun="course" />
      <button type="submit" disabled={pending} className={primary}>{pending ? "Saving…" : course ? "Save course" : "Add course"}</button>
    </form>
  );
}

const FORMAT = `## A heading
Text, with **bold** and [a link](/dashboard/products/new).

- a bullet
1. a numbered step

Example: shown in a green box
Tip: shown in a grey box
Try it: shown in a blue box`;

export function LessonForm({ courseId, lesson }: { courseId: string; lesson: AdminLesson | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveLessonAction.bind(null, lesson ? { lessonId: lesson.id } : { courseId }), {});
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
      <Label title="Video (optional)" hint="Only where the lesson needs one. Paste the link from Cloudflare Stream, Bunny Stream, Vimeo or YouTube. Lock hosted videos to this site in the host's own settings: anyone with an unlisted YouTube link can watch, Pro or not." errors={e?.video}>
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
            <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-sand/40 p-3 text-xs">{FORMAT}</pre>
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
      <Published on={v ? v.published === "1" : Boolean(lesson?.publishedAt)} noun="lesson" />
      <button type="submit" disabled={pending} className={primary}>{pending ? "Saving…" : "Save lesson"}</button>
    </form>
  );
}

/** Asks once more before deleting */
export function DeleteButton({ kind, id, warning }: { kind: "courses" | "lessons"; id: string; warning: string }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const button = "inline-flex h-9 items-center rounded-full px-3.5 text-[0.8rem] font-semibold disabled:opacity-50";
  if (!asking) return <button type="button" onClick={() => setAsking(true)} className={`${button} bg-clay/10 text-clay hover:bg-clay/20`}>Delete</button>;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span role={error ? "alert" : undefined} className={error ? "text-clay" : ""}>{error ?? warning}</span>
      <button type="button" disabled={pending} onClick={() => start(async () => setError((await deleteAction(kind, id)).error))} className={`${button} bg-clay text-white`}>Yes, delete</button>
      <button type="button" disabled={pending} onClick={() => { setAsking(false); setError(undefined); }} className={`${button} bg-sand/70`}>Cancel</button>
    </div>
  );
}
