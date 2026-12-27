// The AI product builder (Pro): a chat in which the AI plans and writes a product, which the creator
// then puts in their store as a draft. A reply can take minutes, longer than one server request may
// live, so it's written in steps (plan, one section, the next…) and every step is saved as it lands.
// A run that is cut short, by the clock or a dropped connection, carries on from the last step.
import { randomUUID } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { and, asc, desc, eq, gte, ne, sql, sum } from "drizzle-orm";
import { db } from "../db/index.js";
import { builderChats, builderMessages, builderUsage, productFiles, products, profiles, stores, type BuilderChat, type BuilderMessage } from "../db/schema.js";
import { env } from "../env.js";
import { alertTeam } from "../lib/alerts.js";
import { claude, costOf } from "../lib/claude.js";
import { renderPdf } from "../lib/document-pdf.js";
import { isWritten, type ProductDoc } from "../lib/document.js";
import { HttpError } from "../lib/errors.js";
import { BUCKETS, safeFileName, storage } from "../lib/storage.js";
import { SYSTEM_PROMPT, TOOLS, runTool, stepLabel } from "./builder-prompt.js";
import { createProduct, deleteFile, deleteProduct } from "./products.js";
import { getSetting } from "./settings.js";

type Content = Anthropic.Beta.BetaContentBlock[];
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const MAX_MESSAGE = 4000;
const NO_NEW_STEP_AFTER = 150_000; // Vercel ends a request at 300 seconds, and a step can take over a minute
const GIVE_UP_AFTER = 280_000;
const BUSY_FOR = 300_000;
const MAX_STEPS = 60;
const MAX_TOKENS = 16_000;

/** What the browser is told while a reply is written, one JSON object per line */
export type BuilderEvent =
  | { t: "text"; d: string }
  | { t: "working"; label: string }
  | { t: "step"; label: string }
  | { t: "section"; n: number; d: string; start?: true }
  | { t: "doc"; doc: ProductDoc; title: string }
  | { t: "notice"; text: string }
  | { t: "ping" }
  | { t: "done"; more: boolean; usedPercent: number }
  | { t: "error"; message: string; code: string };
type Emit = (event: BuilderEvent) => void;

// ---------- Who can use it, and how much ----------
const lagosDay = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** The start of this month and the next, in Lagos (always one hour ahead of UTC) */
function month(now = new Date()) {
  const lagos = new Date(now.getTime() + 3_600_000);
  const at = (m: number) => new Date(Date.UTC(lagos.getUTCFullYear(), m, 1) - 3_600_000);
  return { start: at(lagos.getUTCMonth()), end: at(lagos.getUTCMonth() + 1) };
}

async function spentThisMonth(userId?: string) {
  const [row] = await db
    .select({ total: sum(builderUsage.costMicros).mapWith(Number) })
    .from(builderUsage)
    .where(and(userId ? eq(builderUsage.userId, userId) : undefined, gte(builderUsage.createdAt, month().start)));
  return row?.total ?? 0;
}

/** The allowance is kept in cents and costs in millionths of a dollar */
const allowance = async () => (await getSetting("builder.monthlyCents")) * 10_000;

export async function builderOpen() {
  return Boolean(env.anthropicApiKey) && (await allowance()) > 0;
}

async function usage(userId: string) {
  const [limit, spent] = await Promise.all([allowance(), spentThisMonth(userId)]);
  return { usedPercent: limit ? Math.min(100, Math.round((spent / limit) * 100)) : 100, over: spent >= limit, resetsAt: month().end };
}

/** For the admin panel: what the AI cost us this month, in millionths of a dollar */
export async function builderCost(userId?: string) {
  return { spentMicros: await spentThisMonth(userId), allowanceMicros: await allowance() };
}

/** Pro creators, and admins so the team can try it */
async function hasAccess(userId: string) {
  const [profile] = await db.select({ role: profiles.role, proUntil: profiles.proUntil }).from(profiles).where(eq(profiles.id, userId));
  return profile?.role === "admin" || Boolean(profile?.proUntil && profile.proUntil > new Date());
}

async function requireAccess(userId: string) {
  if (!(await hasAccess(userId))) throw new HttpError(403, "The AI product builder is part of Pro", "pro_required");
}

async function requireReady(userId: string) {
  await requireAccess(userId);
  if (!(await builderOpen())) throw new HttpError(503, "The AI product builder isn't open right now", "builder_closed");
  if ((await usage(userId)).over) {
    throw new HttpError(429, "You've used all of this month's AI allowance. Your work is saved, and you can carry on next month.", "allowance_used");
  }
}

// ---------- Chats ----------
/** The start page. Someone whose Pro ended can still open and download what they made. */
export async function builderHome(userId: string) {
  const [allowed, open, used, chats] = await Promise.all([
    hasAccess(userId), builderOpen(), usage(userId),
    db
      .select({
        id: builderChats.id, title: builderChats.title, updatedAt: builderChats.updatedAt, productId: builderChats.productId,
        sections: sql<number>`coalesce(jsonb_array_length(${builderChats.doc}->'sections'), 0)`.mapWith(Number),
      })
      .from(builderChats)
      .where(eq(builderChats.userId, userId))
      .orderBy(desc(builderChats.updatedAt))
      .limit(100),
  ]);
  return { allowed, open, usedPercent: used.usedPercent, resetsAt: used.resetsAt, chats };
}

async function ownChat(userId: string, chatId: string) {
  const [chat] = await db.select().from(builderChats).where(and(eq(builderChats.id, chatId), eq(builderChats.userId, userId)));
  if (!chat) throw new HttpError(404, "We couldn't find that chat", "not_found");
  return chat;
}

const isBusy = (chat: BuilderChat) => chat.busyUntil !== null && chat.busyUntil > new Date();

export async function chatDetail(userId: string, chatId: string) {
  const chat = await ownChat(userId, chatId);
  const [messages, allowed, open, used, [product]] = await Promise.all([
    db.select().from(builderMessages).where(eq(builderMessages.chatId, chatId)).orderBy(asc(builderMessages.id)),
    hasAccess(userId), builderOpen(), usage(userId),
    chat.productId
      ? db.select({ id: products.id, title: products.title, status: products.status }).from(products).where(eq(products.id, chat.productId))
      : [undefined],
  ]);
  return {
    chat: { id: chat.id, title: chat.title, doc: chat.doc, product: product ?? null, pending: chat.pending, busy: isBusy(chat) },
    messages: forDisplay(messages),
    allowed, open, usedPercent: used.usedPercent, resetsAt: used.resetsAt,
  };
}

export type DisplayMessage = { id: number; from: "creator" | "ai" | "notice"; parts: { type: "text" | "step"; text: string }[] };

/** The chat as the creator sees it: words, and one line for each thing the AI did */
export function forDisplay(rows: BuilderMessage[]): DisplayMessage[] {
  const out: DisplayMessage[] = [];
  let doc: ProductDoc | null = null;
  const failed = new Set(
    rows.filter((r) => r.role === "tool").flatMap((r) => r.content as Anthropic.Beta.BetaToolResultBlockParam[]).filter((b) => b.is_error).map((b) => b.tool_use_id),
  );
  for (const row of rows) {
    if (row.role === "user" || row.role === "notice") {
      out.push({ id: row.id, from: row.role === "user" ? "creator" : "notice", parts: [{ type: "text", text: row.text ?? "" }] });
      continue;
    }
    if (row.role !== "assistant") continue;
    if (out.at(-1)?.from !== "ai") out.push({ id: row.id, from: "ai", parts: [] });
    const { parts } = out.at(-1)!;
    let fresh = true; // text from separate steps gets its own paragraph; within one it's a single run
    for (const block of row.content as Content) {
      if (block.type === "text") {
        const previous = parts.at(-1);
        if (previous?.type === "text" && !fresh) previous.text += block.text;
        else if (block.text) parts.push({ type: "text", text: block.text });
        fresh = false;
      } else if (block.type === "server_tool_use" || (block.type === "tool_use" && !failed.has(block.id))) {
        parts.push({ type: "step", text: stepLabel(block.name, block.input, doc) });
        if (block.name === "save_outline") doc = runTool(block.name, block.input, doc).doc ?? doc;
        fresh = true;
      }
    }
  }
  return out.filter((m) => m.parts.length);
}

const shortTitle = (text: string) => {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length <= 60 ? line : `${line.slice(0, 57).replace(/\s+\S*$/, "")}…`;
};

/** Adds what the creator said. The AI also gets the date, and at the start, who it's talking to. */
async function addMessage(tx: Tx, chat: BuilderChat, text: string) {
  const [previous] = await tx
    .select({ createdAt: builderMessages.createdAt })
    .from(builderMessages)
    .where(and(eq(builderMessages.chatId, chat.id), eq(builderMessages.role, "user"), eq(builderMessages.excluded, false)))
    .orderBy(desc(builderMessages.id))
    .limit(1);
  const today = lagosDay.format(new Date());
  const notes: string[] = [];
  if (!previous || lagosDay.format(previous.createdAt) !== today) notes.push(`Today is ${today}.`);
  if (!previous) {
    const [store] = await tx.select({ name: stores.name, bio: stores.bio }).from(stores).where(eq(stores.ownerId, chat.userId));
    if (store) notes.push(`The creator's store is called ${JSON.stringify(store.name)}${store.bio ? `, described as ${JSON.stringify(store.bio)}` : ""}.`);
  }
  const content: Anthropic.Beta.BetaTextBlockParam[] = [
    ...(notes.length ? [{ type: "text" as const, text: `<context>${notes.join(" ")}</context>` }] : []),
    { type: "text", text },
  ];
  await tx.insert(builderMessages).values({ chatId: chat.id, role: "user", text, content });
  await tx.update(builderChats).set({ pending: true }).where(eq(builderChats.id, chat.id));
}

/** Starts a chat with its first message. The answer is written when the chat is opened (runChat). */
export async function createChat(userId: string, text: string) {
  await requireReady(userId);
  return db.transaction(async (tx) => {
    const [chat] = await tx.insert(builderChats).values({ userId, title: shortTitle(text) }).returning();
    await addMessage(tx, chat!, text);
    return { id: chat!.id };
  });
}

export async function deleteChat(userId: string, chatId: string) {
  const chat = await ownChat(userId, chatId);
  if (isBusy(chat)) throw new HttpError(409, "Stop the answer first, then delete the chat", "busy");
  await db.delete(builderChats).where(eq(builderChats.id, chatId)); // the product made from it stays
}

export async function stopChat(userId: string, chatId: string) {
  await ownChat(userId, chatId);
  await db.update(builderChats).set({ stopRequested: true }).where(eq(builderChats.id, chatId));
}

/**
 * Claims the chat for one answer, saving the creator's message with it. One answer at a time per
 * creator, so the monthly allowance can't be raced past from several tabs.
 */
export async function claimChat(userId: string, chatId: string, text?: string) {
  await requireReady(userId);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`builder:${userId}`}))`);
    const mine = await tx.select().from(builderChats).where(and(eq(builderChats.userId, userId), sql`(${builderChats.id} = ${chatId} or ${builderChats.busyUntil} > now())`));
    const chat = mine.find((c) => c.id === chatId);
    if (!chat) throw new HttpError(404, "We couldn't find that chat", "not_found");
    if (isBusy(chat)) throw new HttpError(409, "It's still writing. Wait for it to finish, or press stop.", "busy");
    if (mine.length > 1) throw new HttpError(409, "It's still writing in another chat. Wait for that one to finish first.", "busy_elsewhere");
    if (text !== undefined) await addMessage(tx, chat, text);
    else if (!chat.pending) throw new HttpError(409, "There's nothing to answer yet", "nothing_pending");
    const [claimed] = await tx
      .update(builderChats)
      .set({ busyUntil: new Date(Date.now() + BUSY_FOR), stopRequested: false })
      .where(eq(builderChats.id, chatId))
      .returning();
    return claimed!;
  });
}

// ---------- Writing an answer ----------
/** What to keep of an answer, to send back next time. Unchanged, except after a second model took over midway. */
export function forHistory(content: Content, ranTools: boolean): Content {
  const takeover = content.findLastIndex((b) => b.type === "fallback");
  return content.filter((block, i) => {
    if (i < takeover) {
      if (block.type === "thinking" || block.type === "redacted_thinking" || block.type === "tool_use") return false;
      if (block.type === "server_tool_use") return content.some((b) => "tool_use_id" in b && b.tool_use_id === block.id);
    }
    return block.type !== "tool_use" || ranTools;
  });
}

class Stopped extends Error {}
class OutOfTime extends Error {}
class CutOff extends Error {}

type StepContext = { chat: BuilderChat; doc: ProductDoc | null; messages: Anthropic.Beta.BetaMessageParam[]; signal: AbortSignal; emit: Emit; maxTokens: number };

/** The text of one field in JSON that's still arriving. The SDK leaves a field out until it's complete. */
export function unfinishedText(json: string, field: string): string {
  const start = json.match(new RegExp(`"${field}"\\s*:\\s*"`));
  if (!start) return "";
  const rest = json.slice(start.index! + start[0].length);
  // Whole characters and whole escapes, up to the closing quote or wherever it stops for now
  const text = rest.match(/^(?:[^"\\]|\\u[0-9a-fA-F]{4}|\\[^u])*/)![0];
  try {
    return JSON.parse(`"${text}"`) as string;
  } catch {
    return "";
  }
}

/** One request to the AI, streamed to the creator as it's written */
async function ask({ chat, doc, messages, signal, emit, maxTokens }: StepContext) {
  const stream = claude().beta.messages.stream(
    {
      model: env.builderModel,
      max_tokens: maxTokens,
      system: SYSTEM_PROMPT,
      tools: TOOLS,
      tool_choice: { type: "auto", disable_parallel_tool_use: true }, // one section per step, so each is saved
      messages,
      cache_control: { type: "ephemeral" }, // the chat so far costs a fraction to read again
      // drop_block: an update to the instructions above must not break chats that are already open
      thinking: { type: "adaptive", block_binding: { prefix_mismatch_behavior: "drop_block" } },
      output_config: { effort: "medium" },
      fallbacks: "default", // if the safety check wrongly declines, another model has a go
      betas: ["server-side-fallback-2026-07-01", "thinking-binding-controls-2026-08-01"],
    },
    { signal },
  );

  let tool = "";
  let json = "";
  let sent = 0;
  let written = 0;
  let started: Anthropic.Beta.BetaMessage | null = null;
  stream.on("streamEvent", (event) => {
    if (event.type === "message_start") started = event.message;
    if (event.type === "content_block_start") {
      const block = event.content_block;
      tool = block.type === "tool_use" || block.type === "server_tool_use" ? block.name : "";
      sent = 0;
      json = "";
      if (tool === "save_outline") emit({ t: "working", label: "Planning the product" });
      else if (tool === "save_listing") emit({ t: "working", label: "Writing the store listing" });
      else if (tool === "web_search") emit({ t: "working", label: "Searching the web" });
    }
    if (event.type === "content_block_delta") {
      if (event.delta.type === "text_delta") written += event.delta.text.length;
      if (event.delta.type === "input_json_delta") {
        written += event.delta.partial_json.length;
        json += event.delta.partial_json;
        if (tool === "write_section") showSection(json);
      }
    }
  });
  // A search finishes partway through an answer, so it's ticked off right away and not at the end
  stream.on("contentBlock", (block) => {
    if (block.type === "server_tool_use") emit({ t: "step", label: stepLabel(block.name, block.input) });
  });
  stream.on("text", (d) => emit({ t: "text", d }));
  // Only for showing: what gets saved is the finished message, checked by runTool
  const showSection = (raw: string) => {
    const number = Number(raw.match(/"number"\s*:\s*(\d+)\s*[,}]/)?.[1]);
    const body = unfinishedText(raw, "body");
    if (!number || body.length <= sent) return;
    if (sent === 0) {
      const title = doc?.sections[number - 1]?.title;
      emit({ t: "working", label: title ? `Writing “${title}”` : `Writing section ${number}` });
      emit({ t: "section", n: number, d: body, start: true });
    } else emit({ t: "section", n: number, d: body.slice(sent) });
    sent = body.length;
  };

  try {
    const message = await stream.finalMessage();
    await record(chat, message);
    return message;
  } catch (error) {
    // A cut-off answer is still paid for. The full count never arrived, so estimate it from the text.
    const partial = started as Anthropic.Beta.BetaMessage | null;
    if (partial) await record(chat, { model: partial.model, usage: { ...partial.usage, output_tokens: Math.ceil(written / 3) } });
    throw error;
  }
}

async function record(chat: BuilderChat, message: Pick<Anthropic.Beta.BetaMessage, "model" | "usage">) {
  const c = costOf(message);
  await db.insert(builderUsage).values({
    userId: chat.userId, chatId: chat.id, model: message.model, inputTokens: c.input, cacheWriteTokens: c.cacheWrite,
    cacheReadTokens: c.cacheRead, outputTokens: c.output, searches: c.searches, costMicros: c.costMicros,
  });
}

let lastAlert = 0;
/** What went wrong, in words for the creator. Problems only the team can fix also go to the team. */
function explain(error: unknown): { message: string; code: string } {
  if (error instanceof CutOff) return { code: "too_long", message: "That came out too long to save. Ask for it in smaller parts." };
  if (error instanceof Anthropic.BadRequestError || error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError || error instanceof Anthropic.NotFoundError) {
    console.error(`[builder] The AI provider refused the request (${error.status}): ${error.message}`);
    if (Date.now() - lastAlert > 3_600_000) {
      lastAlert = Date.now();
      alertTeam("The AI builder isn't working", `Anthropic answered ${error.status}: ${error.message}. Check the API key, the credit balance and the model name.`, "AI builder").catch(() => {});
    }
    return { code: "builder_down", message: "The builder isn't working right now, and we've told our team. Your work is saved." };
  }
  if (error instanceof Anthropic.APIError) {
    console.warn(`[builder] ${error.name} ${error.status ?? ""}: ${error.message}`);
    return { code: "ai_busy", message: "The AI is very busy right now. Your work is saved. Try again in a minute." };
  }
  console.error("[builder]", error);
  return { code: "error", message: "Something went wrong. Your work is saved. Try again." };
}

/** Writes the answer to a claimed chat, step by step, until it's finished or time runs out */
export async function runChat(chat: BuilderChat, emit: Emit) {
  const started = Date.now();
  const abort = new AbortController();
  const giveUp = setTimeout(() => abort.abort(new OutOfTime()), GIVE_UP_AFTER);
  // The stop button reaches whichever server is answering through the database
  const watch = setInterval(async () => {
    const [row] = await db.select({ stop: builderChats.stopRequested }).from(builderChats).where(eq(builderChats.id, chat.id)).catch(() => []);
    if (row?.stop) abort.abort(new Stopped());
  }, 1_500);
  const ping = setInterval(() => emit({ t: "ping" }), 10_000);

  let { doc, title } = chat;
  let pending = true;
  let more = false;
  let failure: { message: string; code: string } | null = null;
  const notice = async (text: string) => {
    await db.insert(builderMessages).values({ chatId: chat.id, role: "notice", text });
    emit({ t: "notice", text });
    pending = false;
  };

  try {
    const rows = await db
      .select()
      .from(builderMessages)
      .where(and(eq(builderMessages.chatId, chat.id), ne(builderMessages.role, "notice"), eq(builderMessages.excluded, false)))
      .orderBy(asc(builderMessages.id));
    const messages = rows.map((r) => ({ role: r.role === "assistant" ? "assistant" : "user", content: r.content }) as Anthropic.Beta.BetaMessageParam);
    const question = rows.findLast((r) => r.role === "user")!;

    let retries = 0;
    let maxTokens = MAX_TOKENS;
    for (let step = 0; ; step++) {
      if (abort.signal.aborted) throw abort.signal.reason;
      if (Date.now() - started > NO_NEW_STEP_AFTER || step >= MAX_STEPS) {
        more = true;
        break;
      }
      if (step > 0 && (await usage(chat.userId)).over) {
        failure = { code: "allowance_used", message: "You've used all of this month's AI allowance. Your work is saved, and it can carry on next month." };
        break;
      }

      let message: Anthropic.Beta.BetaMessage;
      try {
        message = await ask({ chat, doc, messages, signal: abort.signal, emit, maxTokens });
      } catch (error) {
        if (abort.signal.aborted) throw abort.signal.reason;
        // Anything but an answer from the API itself: the line dropped, or the text arrived garbled
        if ((error instanceof Anthropic.APIError && !(error instanceof Anthropic.APIConnectionError)) || retries++ >= 2) throw error;
        continue;
      }

      const reason = message.stop_reason;
      if (reason === "refusal") {
        // Leave the question and what followed out from now on, or the next one would be declined too
        await db.update(builderMessages).set({ excluded: true }).where(and(eq(builderMessages.chatId, chat.id), gte(builderMessages.id, question.id)));
        await notice("The AI's safety check stopped this one. Try saying it another way, or ask for something else.");
        break;
      }
      if (reason === "model_context_window_exceeded") {
        await notice("This chat has become too long for the AI. Start a new one to keep building.");
        break;
      }
      if (reason === "max_tokens" || reason === "schema_enforcement_failed") {
        if (retries++ >= 1) throw new CutOff();
        maxTokens = MAX_TOKENS * 2;
        continue;
      }
      retries = 0;
      maxTokens = MAX_TOKENS;

      const content = forHistory(message.content, reason === "tool_use");
      const calls = content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      const before = doc;
      for (const call of calls) {
        const result = runTool(call.name, call.input, doc);
        if (result.doc) doc = result.doc;
        results.push({ type: "tool_result", tool_use_id: call.id, content: result.text, ...(result.ok ? {} : { is_error: true }) });
      }
      if (doc && doc !== before) title = doc.title;

      const says = content.some((b) => b.type !== "thinking" && b.type !== "redacted_thinking" && b.type !== "fallback");
      if (says) {
        await db.transaction(async (tx) => {
          await tx.insert(builderMessages).values({ chatId: chat.id, role: "assistant", content });
          if (results.length) await tx.insert(builderMessages).values({ chatId: chat.id, role: "tool", content: results });
          await tx.update(builderChats).set({ title, ...(doc !== before ? { doc } : {}) }).where(eq(builderChats.id, chat.id));
        });
        messages.push({ role: "assistant", content: content as Anthropic.Beta.BetaContentBlockParam[] });
        if (results.length) messages.push({ role: "user", content: results });
      }
      for (const block of content) {
        if (block.type === "tool_use" && !results.find((r) => r.tool_use_id === block.id)?.is_error) emit({ t: "step", label: stepLabel(block.name, block.input, doc) });
      }
      // Always send the saved version: a section that was refused must not stay on screen
      if (doc && calls.length) emit({ t: "doc", doc, title });

      if (reason === "tool_use" && calls.length) continue;
      if (reason === "pause_turn" && says) continue;
      if (!says) await notice("The AI had nothing to add. Tell it what you'd like next.");
      pending = false;
      break;
    }
  } catch (error) {
    if (error instanceof Stopped) await notice("You stopped it. Everything it finished is saved. Say “carry on” to continue.");
    else if (error instanceof OutOfTime) more = true;
    else failure = explain(error);
  } finally {
    clearTimeout(giveUp);
    clearInterval(watch);
    clearInterval(ping);
    await db.update(builderChats).set({ busyUntil: null, pending }).where(eq(builderChats.id, chat.id));
  }
  if (failure) emit({ t: "error", ...failure });
  else emit({ t: "done", more, usedPercent: (await usage(chat.userId)).usedPercent });
}

// ---------- From chat to store ----------
async function pdfOf(userId: string, doc: ProductDoc) {
  const [store] = await db.select({ name: stores.name }).from(stores).where(eq(stores.ownerId, userId));
  return { bytes: await renderPdf(doc, store?.name ?? ""), fileName: safeFileName(`${doc.title}.pdf`) };
}

/** The PDF as it stands, finished or not. Works after Pro ends: what they made is theirs. */
export async function chatPdf(userId: string, chatId: string) {
  const { doc } = await ownChat(userId, chatId);
  if (!doc?.sections.some((s) => s.body)) throw new HttpError(409, "There's nothing to download yet", "nothing_written");
  return pdfOf(userId, doc);
}

/** Puts the product in the creator's store as a draft. The next time, replaces the PDF in that product. */
export async function chatToProduct(userId: string, chatId: string) {
  const chat = await ownChat(userId, chatId);
  const { doc } = chat;
  if (isBusy(chat)) throw new HttpError(409, "It's still writing. Wait for it to finish first.", "busy");
  if (!doc || !isWritten(doc)) throw new HttpError(409, "Some sections aren't written yet. Ask the AI to finish them first.", "not_finished");
  if (!chat.productId && !doc.listing) throw new HttpError(409, "It needs a store description and price. Ask the AI to write the store listing.", "no_listing");

  const [existing] = chat.productId ? await db.select().from(products).where(eq(products.id, chat.productId)) : [];
  const product = existing ?? (await createProduct(userId, { kind: "digital", nextSteps: null, title: doc.listing!.title, price: doc.listing!.price, description: doc.listing!.description }));
  try {
    const { bytes, fileName } = await pdfOf(userId, doc);
    const path = `${product.storeId}/${product.id}/${randomUUID()}/${fileName}`;
    const { error } = await storage().from(BUCKETS.files).upload(path, bytes, { contentType: "application/pdf", upsert: false });
    if (error) {
      console.error(`[builder] Couldn't store the PDF: ${error.message}`);
      throw new HttpError(502, "We couldn't save the PDF. Please try again.", "storage_error");
    }
    const [file] = await db.insert(productFiles).values({ productId: product.id, fileName, storagePath: path, sizeBytes: bytes.length, mimeType: "application/pdf" }).returning();
    await db.update(builderChats).set({ productId: product.id, productFileId: file!.id }).where(eq(builderChats.id, chatId));
    // The new file is in place, so buyers are never left without one
    if (existing && chat.productFileId) {
      await deleteFile(userId, product.id, chat.productFileId).catch((e) => {
        if (!(e instanceof HttpError && e.status === 404)) throw e; // the creator had already removed it
      });
    }
  } catch (error) {
    if (!existing) await deleteProduct(userId, product.id).catch((e) => console.error("[builder] Couldn't remove the half-made product:", e));
    throw error;
  }
  return { productId: product.id, created: !existing };
}
