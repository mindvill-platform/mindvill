"use client";

import { useState } from "react";
import type { QuizQuestion } from "@/lib/api";

/** A quick check, not an exam: it says at once whether an answer is right, and they can try again. */
export function Quiz({ questions }: { questions: QuizQuestion[] }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const right = questions.filter((q, i) => picked[i] === q.answer).length;
  return (
    <section aria-label="Quiz" className="space-y-6 rounded-[1.5rem] border border-sand bg-paper p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl font-medium">Check yourself</h2>
        <p className="text-sm text-dust" role="status">{right} of {questions.length} right</p>
      </div>
      {questions.map((q, i) => {
        const choice = picked[i];
        const correct = choice === q.answer;
        return (
          <fieldset key={i} className="space-y-2">
            <legend className="mb-2 font-semibold">{q.question}</legend>
            {q.options.map((option, n) => (
              <label
                key={n}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 has-focus-visible:outline-2 has-focus-visible:outline-accent ${
                  choice !== n ? "border-sand bg-white" : correct ? "border-forest bg-forest/10" : "border-clay bg-clay/10"
                }`}
              >
                <input type="radio" name={`q${i}`} checked={choice === n} onChange={() => setPicked({ ...picked, [i]: n })} className="mt-1 h-4 w-4 shrink-0 accent-forest" />
                {option}
              </label>
            ))}
            {choice !== undefined && (
              <p role="status" className={`text-sm font-semibold ${correct ? "text-forest" : "text-clay"}`}>
                {correct ? `Right. ${q.why ?? ""}` : "Not quite. Try another answer."}
              </p>
            )}
          </fieldset>
        );
      })}
    </section>
  );
}
