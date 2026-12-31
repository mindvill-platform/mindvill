"use client";

import { useActionState, useState, useTransition } from "react";
import { control, Label, LessonForm as Form, primary, Published, Status, type LessonFormState as FormState } from "@/components/academy/lesson-form";
import type { AdminLesson } from "@/lib/admin";
import { deleteAction, saveCourseAction, saveLessonAction } from "./actions";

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
      <Published on={v ? v.published === "1" : Boolean(course?.publishedAt)} noun="course" from="creators" />
      <button type="submit" disabled={pending} className={primary}>{pending ? "Saving…" : course ? "Save course" : "Add course"}</button>
    </form>
  );
}

export function LessonForm({ courseId, lesson }: { courseId: string; lesson: AdminLesson | null }) {
  return (
    <Form
      action={saveLessonAction.bind(null, lesson ? { lessonId: lesson.id } : { courseId })}
      lesson={lesson}
      readers="creators"
      videoHint="Only where the lesson needs one. Paste the link from Cloudflare Stream, Bunny Stream, Vimeo or YouTube. Lock hosted videos to this site in the host's own settings: anyone with an unlisted YouTube link can watch, Pro or not."
      link="/dashboard/products/new"
    />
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
