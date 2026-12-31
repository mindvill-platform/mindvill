// Turning what someone types in a lesson into something safe to store and show. Used by the Academy
// (written by the team) and by creators' own courses.
import { z } from "zod";

/**
 * The player address for a video link, or null if it isn't from a host we know. Lessons can use a hosted
 * video (Cloudflare Stream, Bunny Stream or Vimeo, which can be locked to our site) or YouTube.
 * Accepts the page, share or embed address, and its own output.
 */
export function videoEmbed(link: string): string | null {
  let u: URL;
  try {
    u = new URL(link.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.port || u.username) return null;
  const host = u.hostname.replace(/^(www|m)\./, "");
  const parts = u.pathname.split("/").filter(Boolean);

  if (host === "youtu.be" || host === "youtube.com" || host === "youtube-nocookie.com") {
    const id = host === "youtu.be" ? parts[0] : (u.searchParams.get("v") ?? (/^(embed|shorts|live)$/.test(parts[0] ?? "") ? parts[1] : undefined));
    return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    // vimeo.com/123, vimeo.com/123/abc (unlisted: the second part is needed to play it), player.vimeo.com/video/123?h=abc
    const at = parts.findIndex((p) => /^\d{5,12}$/.test(p));
    if (at < 0) return null;
    const hash = u.searchParams.get("h") ?? (host === "vimeo.com" ? parts[at + 1] : undefined);
    return `https://player.vimeo.com/video/${parts[at]}${hash && /^[0-9a-f]{6,20}$/i.test(hash) ? `?h=${hash}` : ""}`;
  }
  if (/^customer-[a-z0-9]+\.cloudflarestream\.com$/.test(host)) {
    return /^[0-9a-f]{32}$/.test(parts[0] ?? "") ? `https://${host}/${parts[0]}/iframe` : null;
  }
  if (host === "iframe.mediadelivery.net" || host === "player.mediadelivery.net") {
    const [page, library, id] = parts;
    // Bunny is retiring the "iframe" address in February 2027
    return /^(embed|play)$/.test(page ?? "") && /^\d+$/.test(library ?? "") && /^[0-9a-f-]{36}$/.test(id ?? "") ? `https://player.mediadelivery.net/embed/${library}/${id}` : null;
  }
  return null;
}

export type QuizQuestion = { question: string; options: string[]; answer: number; why: string | null };

/**
 * A quiz as it's typed, with an empty line between questions:
 *   What sells best before JAMB?
 *   * Past questions
 *   - A fitness plan
 *   = Buyers want it at that moment.
 * "*" marks the right answer, "-" a wrong one, and "=" says why (optional).
 */
export function parseQuiz(text: string): { questions: QuizQuestion[]; problem: string | null } {
  const questions: QuizQuestion[] = [];
  const blocks = text.replace(/\r/g, "").split(/\n\s*\n/).map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean)).filter((b) => b.length);
  for (const [i, lines] of blocks.entries()) {
    const at = `Quiz question ${i + 1}`;
    const asked = lines.filter((l) => !/^[*=-]/.test(l)).join(" ");
    const options = lines.filter((l) => /^[*-]/.test(l)).map((l) => ({ right: l.startsWith("*"), text: l.slice(1).trim() }));
    if (!asked) return { questions: [], problem: `${at}: write the question on its own line, above the answers` };
    if (options.length < 2 || options.length > 6) return { questions: [], problem: `${at}: give 2 to 6 answers, each on a line starting with * or -` };
    if (options.some((o) => !o.text)) return { questions: [], problem: `${at}: one of the answers is empty` };
    if (options.filter((o) => o.right).length !== 1) return { questions: [], problem: `${at}: mark exactly one right answer with *` };
    questions.push({
      question: asked, options: options.map((o) => o.text), answer: options.findIndex((o) => o.right),
      why: lines.filter((l) => l.startsWith("=")).map((l) => l.slice(1).trim()).join(" ") || null,
    });
  }
  return questions.length > 20 ? { questions: [], problem: "Use 20 quiz questions or fewer" } : { questions, problem: null };
}

export const lessonTitle = z.string().trim().min(3, "Use at least 3 characters").max(120, "Use 120 characters or fewer");

/** A lesson as it's typed in the editor. Comes out with the video's player address. */
export const lessonInput = z
  .object({
    title: lessonTitle,
    chapter: z.string().trim().max(80, "Use 80 characters or fewer").nullish().transform((v) => v || null),
    body: z.string().trim().max(50_000, "That's too long for one lesson: split it"),
    video: z.string().trim().max(300).nullish().transform((v) => v || null),
    quiz: z.string().trim().max(10_000, "That quiz is too long"),
    published: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.video && !videoEmbed(v.video)) ctx.addIssue({ code: "custom", path: ["video"], message: "Paste a link from Cloudflare Stream, Bunny Stream, Vimeo or YouTube" });
    const { problem } = parseQuiz(v.quiz);
    if (problem) ctx.addIssue({ code: "custom", path: ["quiz"], message: problem });
    if (v.published && !v.body && !v.video) ctx.addIssue({ code: "custom", path: ["body"], message: "Write something or add a video before publishing" });
  })
  .transform(({ video, ...rest }) => ({ ...rest, videoUrl: video && videoEmbed(video) }));
export type LessonInput = z.output<typeof lessonInput>;
