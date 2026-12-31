"use client";

import { useId } from "react";
import { CloseIcon, PlusIcon, TrashIcon } from "@/components/dashboard/icons";
import { card, input, problem, small } from "@/lib/looks";
import { newQuestion, type DraftQuestion } from "./quiz-text";

const MOST = 20;

/** Questions with their answers. The filled circle is the right one. */
export function QuizBuilder({ questions, onChange, error }: { questions: DraftQuestion[]; onChange: (questions: DraftQuestion[]) => void; error?: string }) {
  const id = useId();
  const change = (key: number, changes: Partial<DraftQuestion>) => onChange(questions.map((q) => (q.key === key ? { ...q, ...changes } : q)));
  return (
    <section className={`${card} p-5 sm:p-6`}>
      <h2 className="text-lg font-semibold">Quick quiz <span className="text-base font-normal text-dust">(optional)</span></h2>
      <p className="mt-1 text-sm text-dust">A question or two helps people remember. They see at once if they’re right, and can try again.</p>
      {error && <p role="alert" className={`${problem} mt-3`}>{error}</p>}
      <ol className="mt-4 space-y-4">
        {questions.map((q, n) => (
          <li key={q.key} className="space-y-3 rounded-xl border border-sand p-4">
            <div className="flex items-start gap-2">
              <label className="min-w-0 flex-1"><span className="mb-1.5 block text-sm font-semibold">Question {n + 1}</span>
                <input value={q.question} onChange={(e) => change(q.key, { question: e.target.value })} placeholder="When should you add the water?" className={input} />
              </label>
              <button type="button" aria-label={`Delete question ${n + 1}`} onClick={() => onChange(questions.filter((x) => x !== q))} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-dust hover:bg-sand/60 hover:text-clay"><TrashIcon width={17} height={17} /></button>
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm text-dust">Answers. Mark the right one.</legend>
              {q.options.map((o, i) => (
                <div key={i} className="flex items-center gap-2.5">
                  <input type="radio" name={`${id}-${q.key}`} checked={q.answer === i} onChange={() => change(q.key, { answer: i })} aria-label={`Answer ${i + 1} is right`} className="h-5 w-5 shrink-0 accent-forest" />
                  <input value={o} onChange={(e) => change(q.key, { options: q.options.map((x, k) => (k === i ? e.target.value : x)) })} aria-label={`Answer ${i + 1}`} placeholder={`Answer ${i + 1}`} className={`${input} ${q.answer === i ? "border-leaf" : ""}`} />
                  {q.options.length > 2 && <button type="button" aria-label={`Remove answer ${i + 1}`} onClick={() => change(q.key, { options: q.options.filter((_, k) => k !== i), answer: q.answer === i ? 0 : q.answer > i ? q.answer - 1 : q.answer })} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-dust hover:bg-sand/60"><CloseIcon width={15} height={15} /></button>}
                </div>
              ))}
              {q.options.length < 6 && <button type="button" onClick={() => change(q.key, { options: [...q.options, ""] })} className="text-sm font-semibold text-accent">Add an answer</button>}
            </fieldset>
            <label className="block"><span className="mb-1.5 block text-sm font-semibold">Why it’s right <span className="font-normal text-dust">(optional)</span></span>
              <input value={q.why} onChange={(e) => change(q.key, { why: e.target.value })} className={input} />
            </label>
          </li>
        ))}
      </ol>
      {questions.length < MOST && <button type="button" onClick={() => onChange([...questions, newQuestion()])} className={`${small} mt-4`}><PlusIcon width={16} height={16} /> Add a question</button>}
    </section>
  );
}
