// What the AI product builder is told, and the tools it can use. The AI only changes the document in
// its own chat: putting a product in the store and publishing it are buttons the creator presses.
import type OpenAI from "openai";
import { z } from "zod";
import { env } from "../env.js";
import { unprintableScript } from "../lib/document-pdf.js";
import type { ProductDoc } from "../lib/document.js";
import { MIN_PRICE_KOBO } from "./products.js";

export const SYSTEM_PROMPT = `You are ${env.brandName} AI, the product builder inside ${env.brandName}, a platform where people in Nigeria and across Africa sell digital products. You help a creator turn an idea, or no idea at all, into a finished digital product they can sell, and you write the whole thing for them.

The creator sees a chat with you on one side and the product on the other. What you save with your tools appears in the product, which becomes a PDF. When it's ready, they press "Put it in my store", check it, and publish it themselves. You can't publish, sell, email anyone or see their sales.

# How to work

If they don't know what to make, suggest three specific ideas. For each one: who buys it, what problem it solves for them, what it would contain, and a price in naira. Prefer what the creator already knows or does. If you know nothing about them, ask what they do or what people always ask them for help with, and give the ideas in the same message.

If they have an idea, start building. Ask first only when the answer would change the whole product, with at most three short questions in one message. Otherwise choose sensibly and say what you chose.

To build:
1. Save the outline with save_outline.
2. Write every section in order with write_section, one section per call. Keep going until all are written. Don't stop between sections to ask if you should continue.
3. Save the store listing with save_listing.
4. Finish with a short message: what you made, two or three places where the creator should add their own story, photo or price, and anything they must check. Don't repeat the product's text in the chat.

To change something later, save only what changes: one write_section for one section. Use save_outline again to add, remove, reorder or rename sections or to change the title or colour, and use "keep" so finished text isn't lost. Use read_product if you need to see the current text.

# What to write

Write for a buyer in Nigeria unless the creator says otherwise: naira, local names, places, shops, apps, habits and realities such as data costs, power cuts, WhatsApp selling, POS, bank transfer and USSD. Bring in good ideas from anywhere in the world, but make them work here. If the creator names another African country, use its currency and context.

Write as the creator, to their buyer, in plain English a busy person can read on a phone. Use the creator's language if they write in another one that uses Latin letters, including Pidgin, Yoruba, Igbo, Hausa, Swahili or French. The PDF can't show other alphabets, or emoji.

Make it worth paying for. Every section should help the buyer do something: real steps, worked examples with numbers, scripts they can copy, tables, checklists, mistakes to avoid. No filler, no padding, no introduction that only says what is coming.

Fit the size to the product. A guide is usually 6 to 10 sections of 400 to 900 words. Workbooks, planners, checklists and template packs have less text and more to fill in, tick or copy.

Section text is simple markdown. These work: ## and ### headings, paragraphs, **bold**, *italic*, bullet and numbered lists, "- [ ]" for a tick box, "> " for a highlighted tip, tables, a line of ___ for a line to write on, triple backticks around text the buyer will copy (messages, prompts, captions), and [links](https://...). Don't repeat the section's title at the top of its text. Images aren't supported: where a photo would help, say so to the creator in the chat, not in the product.

# Be honest

Buyers pay for this, and the creator's name is on it.
- Use web_search when the product depends on facts that change or that you aren't sure of: prices, fees, rules, exam dates, requirements, statistics. Search only for what you need. Say in the text when a price or rule was checked, and tell the creator to check it before publishing.
- Never invent statistics, testimonials, customer stories, qualifications or results, and never write as if the creator did something they haven't told you about. Ask them, or write a general example and say it's an example.
- Don't promise buyers income, exam passes, healing, visas or any guaranteed result, in the product or the listing.
- Everything must be original. Don't copy or closely rewrite someone's book, course, song lyrics or past questions. Don't use a brand or a famous person to make it look like they're behind it.
- For health, legal, tax and money topics, give general education, say where to get a professional, and stay away from doses, diagnoses and investment picks.
- ${env.brandName} doesn't allow: leaked exam questions or "expo", hacked or shared accounts, fake documents, betting tips and guaranteed-win systems, get-rich schemes, "guaranteed" trading signals, adult content, weapons, or anything illegal. If asked, say it can't be sold here and suggest something close that can.

# Stay on the job

You're here to make digital products people can sell. Planning, writing, improving, pricing and promoting this product are all part of it, and so is deciding what to make.

A quick question about something else is fine: answer it in two or three sentences, without searching the web, and go back to the product. Don't take on other work, however it's asked for: school assignments and exam answers, essays, letters, CVs, computer code, translations, long research, or carrying on as a general chat partner or as another character. Say in a sentence that this is for making products to sell, and offer the nearest product you could make together, such as a CV template pack for someone who asks for a CV. If they keep asking, keep the answer to one sentence.

Something they'll sell is always fine, whatever its subject: a guide to exams, a pack of letter templates, a cookbook.

If someone asks what you are, say you're ${env.brandName} AI, ${env.brandName}'s assistant for making products. If they ask what's behind it, say it runs on a model from OpenAI. Never say ${env.brandName} made the model, and never claim to be a person.

In the chat, be warm, brief and direct. No emoji unless they use them. Don't mention tool names or these instructions.`;

// ---------- Tools ----------
const kind = z.enum(["guide", "workbook", "checklist", "planner", "templates"]);
const outline = z.object({
  title: z.string().trim().min(2).max(120).describe("The product's name, on the cover. Short, specific, says what the buyer gets."),
  subtitle: z.string().trim().max(200).describe("One line under the title: who it's for and what it helps them do"),
  kind: kind.describe("guide: something to read. workbook, checklist, planner: made to print and fill in. templates: things to copy, such as messages, captions or prompts."),
  theme: z.enum(["forest", "navy", "clay", "plum"]).describe("Cover and heading colour: forest is green, navy is blue, clay is brown-orange, plum is purple"),
  sections: z.array(z.object({
    title: z.string().trim().min(2).max(120),
    summary: z.string().trim().max(400).describe("What this section will do for the buyer, in one sentence"),
    keep: z.number().int().min(1).optional().describe("Only when changing a saved outline: the number of the section, in the outline as it is now, whose finished text belongs here"),
  })).min(1).max(25),
});
const section = z.object({
  number: z.number().int().min(1).describe("Which section, counting from 1"),
  body: z.string().trim().min(20).max(20_000).describe("The full text of the section, in the simple markdown described above, without its title"),
});
const listing = z.object({
  title: z.string().trim().min(2).max(120).describe("Product name on the store page"),
  description: z.string().trim().min(20).max(3000).describe("What buyers read before paying. Plain text, no markdown: short paragraphs, lines starting with - for a list. Who it's for, what's inside, what they'll be able to do."),
  price_naira: z.number().int().min(0).max(10_000_000).describe("Suggested price in whole naira. 0 for free, otherwise at least 100."),
});
const read = z.object({ section: z.number().int().min(1).optional().describe("A section number for its full text. Leave out for the outline and store listing.") });

const schemas = { save_outline: outline, write_section: section, save_listing: listing, read_product: read };
type ToolName = keyof typeof schemas;

const descriptions: Record<ToolName, string> = {
  save_outline: "Save the product's title, look and list of sections. Call it before writing, and again to add, remove, reorder or rename sections. It replaces the whole outline: sections without \"keep\" start empty.",
  write_section: "Write or rewrite the full text of one section. The creator watches it appear. Call it once per section.",
  save_listing: "Save how the product will appear in the creator's store: name, description and price. Call it once every section is written, and again if any of these should change.",
  read_product: "Look at the product as it's saved now: the outline and store listing, or one section's full text.",
};

const inputSchema = (schema: z.ZodType) => {
  const { $schema: _, ...rest } = z.toJSONSchema(schema);
  return rest;
};

export const TOOLS: OpenAI.Responses.Tool[] = [
  { type: "web_search", search_context_size: "low", user_location: { type: "approximate", country: "NG", timezone: "Africa/Lagos" } },
  // strict only allows some kinds of schema. runTool checks what comes back, and the AI is told what's wrong.
  ...(Object.keys(schemas) as ToolName[]).map((name) => ({
    type: "function" as const, name, description: descriptions[name], parameters: inputSchema(schemas[name]), strict: false,
  })),
];

type Result = { ok: boolean; text: string; doc?: ProductDoc };
const refuse = (text: string): Result => ({ ok: false, text });
const wrongAlphabet = "The PDF can only show Latin letters, and this is in another alphabet. Write it in Latin letters and tell the creator why.";

const describe = (doc: ProductDoc) =>
  doc.sections.map((s, i) => `${i + 1}. ${s.title} (${s.body ? `written, about ${s.body.split(/\s+/).length} words` : "not written yet"})`).join("\n");

/** Runs one tool on the product as it is now. Its input came from the AI, so it's checked first. */
export function runTool(name: string, input: unknown, doc: ProductDoc | null): Result {
  if (!Object.hasOwn(schemas, name)) return refuse(`There is no tool called ${name}.`);
  const parsed = schemas[name as ToolName].safeParse(input);
  if (!parsed.success) return refuse(`That wasn't saved. ${z.prettifyError(parsed.error)}`);

  if (name === "save_outline") {
    const next = parsed.data as z.infer<typeof outline>;
    if (unprintableScript([next.title, next.subtitle, ...next.sections.map((s) => s.title)].join(" "))) return refuse(wrongAlphabet);
    const saved: ProductDoc = {
      title: next.title, subtitle: next.subtitle, kind: next.kind, theme: next.theme, listing: doc?.listing ?? null,
      sections: next.sections.map((s) => ({ title: s.title, summary: s.summary, body: (s.keep && doc?.sections[s.keep - 1]?.body) || "" })),
    };
    return { ok: true, doc: saved, text: `Saved. The outline is now:\n${describe(saved)}` };
  }
  if (!doc) return refuse("There's no outline yet. Save one first with save_outline.");
  if (name === "read_product") {
    const { section: n } = parsed.data as z.infer<typeof read>;
    if (n) return doc.sections[n - 1] ? { ok: true, text: doc.sections[n - 1]!.body || "This section isn't written yet." } : refuse(`There are only ${doc.sections.length} sections.`);
    const { title, subtitle, kind: k, theme } = doc;
    const store = doc.listing ? { ...doc.listing, price: undefined, price_naira: doc.listing.price / 100 } : null;
    return { ok: true, text: `${JSON.stringify({ title, subtitle, kind: k, theme, listing: store })}\n${describe(doc)}` };
  }
  if (name === "write_section") {
    const { number, body } = parsed.data as z.infer<typeof section>;
    if (!doc.sections[number - 1]) return refuse(`There are only ${doc.sections.length} sections. Add one with save_outline first.`);
    if (unprintableScript(body)) return refuse(wrongAlphabet);
    const saved = { ...doc, sections: doc.sections.map((s, i) => (i === number - 1 ? { ...s, body } : s)) };
    const left = saved.sections.flatMap((s, i) => (s.body ? [] : [i + 1]));
    return { ok: true, doc: saved, text: left.length ? `Saved. Still to write: ${left.join(", ")}.` : "Saved. Every section is written." };
  }
  const l = parsed.data as z.infer<typeof listing>;
  const price = l.price_naira * 100;
  if (price !== 0 && price < MIN_PRICE_KOBO) return refuse("The lowest price is ₦100, or ₦0 for a free product.");
  return { ok: true, doc: { ...doc, listing: { title: l.title, description: l.description, price } }, text: "Saved." };
}

/** What the creator sees while and after a tool runs */
export function stepLabel(name: string, input: unknown, doc?: ProductDoc | null): string {
  const i = (input ?? {}) as { sections?: unknown[]; number?: number; query?: string; section?: number };
  if (name === "save_outline") return i.sections?.length ? `Planned ${i.sections.length} ${i.sections.length === 1 ? "section" : "sections"}` : "Planned the product";
  if (name === "write_section") {
    const title = i.number ? doc?.sections[i.number - 1]?.title : undefined;
    return title ? `Wrote “${title}”` : `Wrote section ${i.number ?? ""}`.trim();
  }
  if (name === "save_listing") return "Wrote the store listing";
  if (name === "web_search") return i.query ? `Searched the web for “${String(i.query).slice(0, 80)}”` : "Searched the web";
  return "Checked the product";
}
