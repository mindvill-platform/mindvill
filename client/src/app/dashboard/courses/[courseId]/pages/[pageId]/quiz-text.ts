import type { QuizQuestion } from "@/lib/api";

// A quiz is kept as text (parseQuiz in server/src/lib/lesson.ts): the question, "* " before the right answer,
// "- " before a wrong one and "= " before why, with an empty line between questions.
export type DraftQuestion = { key: number; question: string; options: string[]; answer: number; why: string };

let lastKey = 0;
export const newQuestion = (): DraftQuestion => ({ key: ++lastKey, question: "", options: ["", ""], answer: 0, why: "" });

export function fromQuestions(text: string): DraftQuestion[] {
  return text.split(/\n\s*\n/).filter((b) => b.trim()).map((block) => {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const options = lines.filter((l) => /^[*-]/.test(l));
    return {
      key: ++lastKey, question: lines.filter((l) => !/^[*=-]/.test(l)).join(" "), options: options.map((l) => l.slice(1).trim()),
      answer: Math.max(options.findIndex((l) => l.startsWith("*")), 0), why: lines.filter((l) => l.startsWith("=")).map((l) => l.slice(1).trim()).join(" "),
    };
  });
}

// A line break or a leading "*", "-" or "=" would change what the text means
const line = (s: string) => s.replace(/\s+/g, " ").trim();
const question = (s: string) => line(s).replace(/^[*=-]+\s*/, "");

/** Boxes left empty are left out, so a half-made question says what's missing when it's saved */
export const toText = (questions: DraftQuestion[]) =>
  questions
    .map((q) => [question(q.question), ...q.options.flatMap((o, i) => (line(o) ? [`${i === q.answer ? "*" : "-"} ${line(o)}`] : [])), ...(line(q.why) ? [`= ${line(q.why)}`] : [])].filter(Boolean).join("\n"))
    .filter(Boolean)
    .join("\n\n");

export const toQuestions = (questions: DraftQuestion[]): QuizQuestion[] =>
  questions.filter((q) => q.question.trim() && q.options.some((o) => o.trim())).map((q) => ({ question: q.question, options: q.options, answer: q.answer, why: q.why || null }));
