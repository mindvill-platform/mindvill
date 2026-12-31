"use client";

import { input } from "@/lib/looks";

export const DESCRIPTION_MAX = 300;
export type Details = { title: string; description: string };

/** The name and the short description under it, with how much room is left */
export function DetailsFields({ value, onChange, errors, disabled = false }: { value: Details; onChange: (details: Details) => void; errors: Record<string, string[]>; disabled?: boolean }) {
  // One written before the limit keeps its length, so nobody's words are cut off
  const max = Math.max(DESCRIPTION_MAX, value.description.length);
  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="course-title" className="block text-sm font-semibold">Course name</label>
        <input id="course-title" required maxLength={120} disabled={disabled} value={value.title} onChange={(e) => onChange({ ...value, title: e.target.value })} placeholder="Bread baking for beginners" aria-invalid={Boolean(errors.title) || undefined} className={input} />
        {errors.title && <p role="alert" className="text-sm text-clay">{errors.title[0]}</p>}
      </div>
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="course-description" className="block text-sm font-semibold">Short description</label>
          <span className="tabular text-xs text-dust">{value.description.length} / {max}</span>
        </div>
        <textarea id="course-description" rows={3} maxLength={max} disabled={disabled} value={value.description} onChange={(e) => onChange({ ...value, description: e.target.value })} placeholder="What will they be able to do at the end, and who is it for?" className={input} />
        {errors.description && <p role="alert" className="text-sm text-clay">{errors.description[0]}</p>}
      </div>
    </div>
  );
}
