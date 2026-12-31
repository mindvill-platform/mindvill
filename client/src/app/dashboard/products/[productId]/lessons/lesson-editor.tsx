"use client";

import { useState, useTransition } from "react";
import { LessonForm } from "@/components/academy/lesson-form";
import type { OwnLesson } from "@/lib/api";
import { deleteLessonAction, saveCourseLessonAction } from "../../lesson-actions";

export function LessonEditor({ productId, lesson }: { productId: string; lesson: OwnLesson | null }) {
  return (
    <LessonForm
      action={saveCourseLessonAction.bind(null, productId, lesson?.id ?? null)}
      lesson={lesson}
      readers="students"
      startPublished
      videoHint="Upload your video to YouTube (set it to Unlisted), Vimeo, Bunny Stream or Cloudflare Stream, then paste its link. Anyone who has an unlisted YouTube link can watch it, so use one of the others if that matters to you."
      link="https://example.com"
      extra={(values) => (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="freePreview" value="1" defaultChecked={values ? values.freePreview === "1" : lesson?.freePreview} className="h-4 w-4 accent-forest" />
          Free preview (anyone can open this lesson before paying)
        </label>
      )}
    />
  );
}

/** Asks once more before deleting */
export function DeleteLesson({ productId, lessonId }: { productId: string; lessonId: string }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  if (!asking) return <button type="button" onClick={() => setAsking(true)} className="text-sm font-medium text-clay hover:underline">Delete lesson</button>;
  const button = "inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold disabled:opacity-50";
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span role={error ? "alert" : undefined} className={error ? "text-clay" : ""}>{error ?? "Delete this lesson for good?"}</span>
      {!error && <button type="button" disabled={pending} onClick={() => start(async () => setError((await deleteLessonAction(productId, lessonId)).error))} className={`${button} bg-clay text-white`}>Yes, delete</button>}
      <button type="button" disabled={pending} onClick={() => { setAsking(false); setError(undefined); }} className={`${button} bg-sand/70`}>{error ? "Close" : "Cancel"}</button>
    </div>
  );
}
