// The AI product builder (Pro): a chat in which the AI plans and writes a product, which the creator
// then puts in their store as a draft. A reply can take minutes, longer than one server request may
// live, so it's written in steps (plan, one section, the next…) and every step is saved as it lands.
// A run that is cut short, by the clock or a dropped connection, carries on from the last step.
import { createHash, randomUUID } from "node:crypto";
import { and, asc, desc, eq, gte, ne, sql } from "drizzle-orm";
import OpenAI from "openai";
import { db } from "../db/index.js";
import { builderChats, builderMessages, builderUsage, productFiles, products, profiles, stores, type BuilderChat, type BuilderMessage } from "../db/schema.js";
import { env } from "../env.js";
import { alertTeam } from "../lib/alerts.js";
import { lagosDay, lagosMonth, proMonth } from "../lib/dates.js";
import { renderPdf } from "../lib/document-pdf.js";
import { isWritten, type ProductDoc } from "../lib/document.js";
import { HttpError } from "../lib/errors.js";
import { costMicros, openai, usageOf, type Usage } from "../lib/openai.js";
import { BUCKETS, safeFileName, storage } from "../lib/storage.js";
import { ideasFor } from "./builder-ideas.js";
import { SYSTEM_PROMPT, TOOLS, runTool, stepLabel } from "./builder-prompt.js";
import { createProduct, deleteFile, deleteProduct } from "./products.js";
import { getSetting } from "./settings.js";

type Input = OpenAI.Responses.ResponseInputItem;
type Output = OpenAI.Responses.ResponseOutputItem;
type ToolResult = OpenAI.Responses.ResponseInputItem.FunctionCallOutput;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const MAX_MESSAGE = 4000;
const NO_NEW_STEP_AFTER = 150_000; // Vercel ends a request at 300 seconds, and a step can take over a minute
const GIVE_UP_AFTER = 280_000;
const BUSY_FOR = 300_000;
const MAX_STEPS = 60;
const MAX_TOKENS = 16_000; // in one step, thinking included
const MAX_SEARCHES = 4; // in one step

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
const today = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const dayAndMonth = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "long" });

/** The limits are set in cents and costs are kept in millionths of a dollar */
const monthlyLimit = async () => (await getSetting("builder.monthlyCents")) * 10_000;
const dailyLimit = async () => (await getSetting("builder.dailyCents")) * 10_000;

export async function builderOpen() {
  return Boolean(env.openaiApiKey) && (await monthlyLimit()) > 0;
}

/**
 * What a creator has used, against two limits: a day in Lagos, and a month of their Pro plan. The
 * month starts when they paid, not on the 1st, so one payment never gets two months' allowance.
 */
async function usage(userId: string) {
  const [profile] = await db.select({ proUntil: profiles.proUntil }).from(profiles).where(eq(profiles.id, userId));
  const until = profile?.proUntil && profile.proUntil > new Date() ? profile.proUntil : null;
  const month = until ? proMonth(until) : lagosMonth();
  const day = lagosDay();
  const since = (from: Date) => sql<string>`coalesce(sum(${builderUsage.costMicros}) filter (where ${builderUsage.createdAt} >= ${from.toISOString()}::timestamptz), 0)`.mapWith(Number);
  const [perMonth, perDay, [spent]] = await Promise.all([
    monthlyLimit(), dailyLimit(),
    db
      .select({ month: since(month.start), day: since(day.start) })
      .from(builderUsage)
      .where(and(eq(builderUsage.userId, userId), gte(builderUsage.createdAt, month.start < day.start ? month.start : day.start))),
  ]);
  const percent = (used: number, limit: number) => (limit ? Math.min(100, Math.round((used / limit) * 100)) : 100);
  return {
    spentMicros: spent!.month,
    usedPercent: percent(spent!.month, perMonth),
    resetsAt: month.end,
    today: perDay ? { usedPercent: percent(spent!.day, perDay), resetsAt: day.end } : null,
    /** Which limit they've reached. The month comes first: a new day doesn't help then. */
    paused: spent!.month >= perMonth ? ("month" as const) : perDay && spent!.day >= perDay ? ("day" as const) : null,
    /** The next month's allowance needs another Pro payment */
    lastMonth: until !== null && month.end >= until,
  };
}

function limitReached({ paused, resetsAt, lastMonth }: Awaited<ReturnType<typeof usage>>) {
  if (paused === "day") return { code: "daily_limit", message: "You've reached today's AI limit. Your work is saved, and the builder opens again at midnight, Lagos time." };
  if (paused === "month") {
    const again = lastMonth ? `with your next month of Pro, from ${dayAndMonth.format(resetsAt)}` : `on ${dayAndMonth.format(resetsAt)}`;
    return { code: "allowance_used", message: `You've used this month's AI allowance. Your work is saved, and it starts again ${again}.` };
  }
  return null;
}

/** What the pages show about the limits */
const shown = ({ usedPercent, resetsAt, today: day, paused, lastMonth }: Awaited<ReturnType<typeof usage>>) => ({ usedPercent, resetsAt, today: day, paused, lastMonth });

/** For the admin panel: what the AI cost us this month, in millionths of a dollar. For one creator, their month of Pro. */
export async function builderCost(userId?: string) {
  if (userId) return { spentMicros: (await usage(userId)).spentMicros, allowanceMicros: await monthlyLimit() };
  const [row] = await db
    .select({ total: sql<string>`coalesce(sum(${builderUsage.costMicros}), 0)`.mapWith(Number) })
    .from(builderUsage)
    .where(gte(builderUsage.createdAt, lagosMonth().start));
  return { spentMicros: row!.total, allowanceMicros: await monthlyLimit() };
}

/** Pro creators, and admins so the team can try it */
async function hasAccess(userId: string) {
  const [profile] = await db.select({ role: profiles.role, proUntil: profiles.proUntil }).from(profiles).where(eq(profiles.id, userId));
  return profile?.role === "admin" || Boolean(profile?.proUntil && profile.proUntil > new Date());
}

async function requireAccess(userId: string) {
  if (!(await hasAccess(userId))) throw new HttpError(403, `${env.brandName} AI is part of Pro`, "pro_required");
}

async function requireReady(userId: string) {
  await requireAccess(userId);
  if (!(await builderOpen())) throw new HttpError(503, `${env.brandName} AI isn't open right now`, "builder_closed");
  const limit = limitReached(await usage(userId));
  if (limit) throw new HttpError(429, limit.message, limit.code);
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
        written: sql<number>`(select count(*) from jsonb_array_elements(${builderChats.doc}->'sections') s where s->>'body' <> '')`.mapWith(Number),
      })
      .from(builderChats)
      .where(eq(builderChats.userId, userId))
      .orderBy(desc(builderChats.updatedAt))
      .limit(100),
  ]);
  // Suggestions are an extra: if they can't be worked out, the page still opens without them
  const ideas = await ideasFor(userId, chats).catch((error: unknown) => {
    console.error("[builder] Couldn't pick ideas:", error);
    return [];
  });
  return { allowed, open, ...shown(used), chats, ideas };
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
    allowed, open, ...shown(used),
  };
}

export type DisplayMessage = { id: number; from: "creator" | "ai" | "notice"; parts: { type: "text" | "step"; text: string }[] };

const FAILED = "Error: "; // how the AI, and forDisplay, know a tool call was refused
const parsed = (json: string): unknown => {
  try {
    return JSON.parse(json);
  } catch {
    return undefined; // runTool refuses it and says why
  }
};
const saidIn = (item: OpenAI.Responses.ResponseOutputMessage) => item.content.map((c) => (c.type === "output_text" ? c.text : "")).join("");
/** The words it searched for, or null when it only opened a page it had found */
const searchedFor = (item: OpenAI.Responses.ResponseFunctionWebSearch) =>
  item.action?.type === "search" ? (item.action.queries?.[0] ?? item.action.query ?? "") : null;

/** The chat as the creator sees it: words, and one line for each thing the AI did */
export function forDisplay(rows: BuilderMessage[]): DisplayMessage[] {
  const out: DisplayMessage[] = [];
  let doc: ProductDoc | null = null;
  const failed = new Set(
    rows.filter((r) => r.role === "tool").flatMap((r) => r.content as ToolResult[]).filter((t) => String(t.output).startsWith(FAILED)).map((t) => t.call_id),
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
    for (const item of row.content as Output[]) {
      if (item.type === "message") {
        const said = saidIn(item);
        const previous = parts.at(-1);
        if (previous?.type === "text" && !fresh) previous.text += said;
        else if (said) parts.push({ type: "text", text: said });
        fresh = false;
      } else if (item.type === "web_search_call") {
        if (searchedFor(item) === null) continue;
        parts.push({ type: "step", text: stepLabel("web_search", { query: searchedFor(item) }) });
        fresh = true;
      } else if (item.type === "function_call" && !failed.has(item.call_id)) {
        const input = parsed(item.arguments);
        parts.push({ type: "step", text: stepLabel(item.name, input, doc) });
        if (item.name === "save_outline") doc = runTool(item.name, input, doc).doc ?? doc;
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
  const now = today.format(new Date());
  const notes: string[] = [];
  if (!previous || today.format(previous.createdAt) !== now) notes.push(`Today is ${now}.`);
  if (!previous) {
    const [store] = await tx.select({ name: stores.name, bio: stores.bio }).from(stores).where(eq(stores.ownerId, chat.userId));
    if (store) notes.push(`The creator's store is called ${JSON.stringify(store.name)}${store.bio ? `, described as ${JSON.stringify(store.bio)}` : ""}.`);
  }
  const content: Input[] = [{
    role: "user",
    content: [
      ...(notes.length ? [{ type: "input_text" as const, text: `<context>${notes.join(" ")}</context>` }] : []),
      { type: "input_text", text },
    ],
  }];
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
 * creator, so the limits can't be raced past from several tabs.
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
class Stopped extends Error {}
class OutOfTime extends Error {}
class CutOff extends Error {}
/** The AI provider gave up partway through an answer */
class Failed extends Error {}

type StepContext = { chat: BuilderChat; doc: ProductDoc | null; input: Input[]; signal: AbortSignal; emit: Emit; maxTokens: number };

/** The text of one field in JSON that's still arriving */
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
async function ask({ chat, doc, input, signal, emit, maxTokens }: StepContext): Promise<OpenAI.Responses.Response> {
  let json = "";
  let sent = 0;
  let written = 0;
  // Only for showing: what gets saved is the finished call, checked by runTool
  const showSection = () => {
    const number = Number(json.match(/"number"\s*:\s*(\d+)\s*[,}]/)?.[1]);
    const body = unfinishedText(json, "body");
    if (!number || body.length <= sent) return;
    if (sent === 0) {
      const title = doc?.sections[number - 1]?.title;
      emit({ t: "working", label: title ? `Writing “${title}”` : `Writing section ${number}` });
      emit({ t: "section", n: number, d: body, start: true });
    } else emit({ t: "section", n: number, d: body.slice(sent) });
    sent = body.length;
  };

  const stream = await openai().responses.create(
    {
      model: env.builderModel,
      // The instructions go first and the chat after, always in the same order: what was sent before costs a fraction to read again
      input: [{ role: "developer", content: SYSTEM_PROMPT }, ...input],
      tools: TOOLS,
      max_tool_calls: MAX_SEARCHES, // counts searches only
      parallel_tool_calls: false, // one section per step, so each is saved
      reasoning: { effort: "medium" },
      max_output_tokens: maxTokens,
      store: false, // the chat is kept here, not at OpenAI
      safety_identifier: createHash("sha256").update(chat.userId).digest("hex"), // so one person's misuse isn't held against everyone
      stream: true,
    },
    { signal },
  );

  let response: OpenAI.Responses.Response | null = null;
  let tool = "";
  try {
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") {
        written += event.delta.length;
        emit({ t: "text", d: event.delta });
      } else if (event.type === "response.function_call_arguments.delta") {
        written += event.delta.length;
        json += event.delta;
        if (tool === "write_section") showSection();
      } else if (event.type === "response.output_item.added") {
        tool = event.item.type === "function_call" ? event.item.name : "";
        json = "";
        sent = 0;
        if (tool === "save_outline") emit({ t: "working", label: "Planning the product" });
        else if (tool === "save_listing") emit({ t: "working", label: "Writing the store listing" });
        else if (event.item.type === "web_search_call") emit({ t: "working", label: "Searching the web" });
      } else if (event.type === "response.output_item.done" && event.item.type === "web_search_call") {
        // A search finishes partway through an answer, so it's ticked off right away and not at the end
        const query = searchedFor(event.item);
        if (query !== null) emit({ t: "step", label: stepLabel("web_search", { query }) });
      } else if (event.type === "response.completed" || event.type === "response.incomplete" || event.type === "response.failed") {
        response = event.response;
      }
    }
  } finally {
    if (response?.usage) await record(chat, usageOf(response));
    else if (!response) {
      // A cut-off answer is still paid for. Its count never arrived, so estimate it from the text, leaning high.
      const read = JSON.stringify(input, (key, value) => (key === "encrypted_content" ? undefined : value)).length + SYSTEM_PROMPT.length;
      await record(chat, { input: Math.ceil(read / 4), cacheRead: 0, cacheWrite: 0, output: Math.ceil(written / 3), searches: 0 });
    }
  }
  if (!response) throw new Failed("The answer stopped arriving");
  if (response.status === "failed" && !declined(response)) throw new Failed(`${response.error?.code}: ${response.error?.message}`);
  return response;
}

/** OpenAI's safety check, or the model itself, wouldn't answer */
function declined({ status, error, incomplete_details: incomplete, output }: OpenAI.Responses.Response) {
  if (status === "failed") return ["invalid_prompt", "bio_policy", "misalignment_policy_violation"].includes(error?.code ?? "");
  return incomplete?.reason === "content_filter" || output.some((item) => item.type === "message" && item.content.some((c) => c.type === "refusal"));
}

async function record(chat: BuilderChat, u: Usage) {
  await db.insert(builderUsage).values({
    userId: chat.userId, chatId: chat.id, model: env.builderModel, inputTokens: u.input, cacheWriteTokens: u.cacheWrite,
    cacheReadTokens: u.cacheRead, outputTokens: u.output, searches: u.searches, costMicros: costMicros(env.builderModel, u),
  });
}

let lastAlert = 0;
/** What went wrong, in words for the creator. Problems only the team can fix also go to the team. */
function explain(error: unknown): { message: string; code: string } {
  if (error instanceof CutOff) return { code: "too_long", message: "That came out too long to save. Ask for it in smaller parts." };
  if (error instanceof OpenAI.APIError) {
    // Out of credit or at a spending limit is also a 429, but waiting won't fix it
    const ours = [400, 401, 403, 404].includes(error.status ?? 0) || error.type === "insufficient_quota" || /quota|balance|spend_limit|usage_limit/.test(error.code ?? "");
    if (!ours) {
      console.warn(`[builder] ${error.name} ${error.status ?? ""}: ${error.message}`);
      return { code: "ai_busy", message: `${env.brandName} AI is very busy right now. Your work is saved. Try again in a minute.` };
    }
    console.error(`[builder] OpenAI refused the request (${error.status} ${error.code ?? ""}): ${error.message}`);
    if (Date.now() - lastAlert > 3_600_000) {
      lastAlert = Date.now();
      alertTeam("The AI builder isn't working", `OpenAI answered ${error.status}: ${error.message}. Check the API key, the credit balance, the spending limit and the model name.`, "AI builder").catch(() => {});
    }
    return { code: "builder_down", message: "The builder isn't working right now, and we've told our team. Your work is saved." };
  }
  if (error instanceof Failed) {
    console.warn(`[builder] ${error.message}`);
    return { code: "ai_busy", message: `${env.brandName} AI is very busy right now. Your work is saved. Try again in a minute.` };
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
    const input = rows.flatMap((r) => r.content as Input[]);
    const question = rows.findLast((r) => r.role === "user")!;

    let retries = 0;
    let maxTokens = MAX_TOKENS;
    for (let step = 0; ; step++) {
      if (abort.signal.aborted) throw abort.signal.reason;
      if (Date.now() - started > NO_NEW_STEP_AFTER || step >= MAX_STEPS) {
        more = true;
        break;
      }
      const limit = limitReached(await usage(chat.userId));
      if (limit) {
        failure = limit;
        break;
      }

      let response: OpenAI.Responses.Response;
      try {
        response = await ask({ chat, doc, input, signal: abort.signal, emit, maxTokens });
      } catch (error) {
        if (abort.signal.aborted) throw abort.signal.reason;
        // Anything but a refused request: the line dropped, or the AI gave up partway
        if ((error instanceof OpenAI.APIError && !(error instanceof OpenAI.APIConnectionError)) || retries++ >= 2) throw error;
        continue;
      }

      if (declined(response)) {
        // Leave the question and what followed out from now on, or the next one would be declined too
        await db.update(builderMessages).set({ excluded: true }).where(and(eq(builderMessages.chatId, chat.id), gte(builderMessages.id, question.id)));
        await notice(`${env.brandName} AI's safety check stopped this one. Try saying it another way, or ask for something else.`);
        break;
      }
      if (response.status === "incomplete") {
        if (retries++ >= 1) throw new CutOff();
        maxTokens = MAX_TOKENS * 2;
        continue;
      }
      retries = 0;
      maxTokens = MAX_TOKENS;

      const { output } = response;
      const calls = output.filter((item) => item.type === "function_call");
      const results: ToolResult[] = [];
      const steps: string[] = [];
      const before = doc;
      for (const call of calls) {
        const args = parsed(call.arguments);
        const result = runTool(call.name, args, doc);
        if (result.doc) doc = result.doc;
        if (result.ok) steps.push(stepLabel(call.name, args, doc));
        results.push({ type: "function_call_output", call_id: call.call_id, output: result.ok ? result.text : FAILED + result.text });
      }
      if (doc && doc !== before) title = doc.title;

      const says = output.some((item) => item.type !== "reasoning");
      if (says) {
        await db.transaction(async (tx) => {
          await tx.insert(builderMessages).values({ chatId: chat.id, role: "assistant", content: output });
          if (results.length) await tx.insert(builderMessages).values({ chatId: chat.id, role: "tool", content: results });
          await tx.update(builderChats).set({ title, ...(doc !== before ? { doc } : {}) }).where(eq(builderChats.id, chat.id));
        });
        input.push(...(output as Input[]), ...results);
      }
      for (const label of steps) emit({ t: "step", label });
      // Always send the saved version: a section that was refused must not stay on screen
      if (doc && calls.length) emit({ t: "doc", doc, title });

      if (calls.length) continue;
      if (!says) await notice(`${env.brandName} AI had nothing to add. Tell it what you'd like next.`);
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
  if (!doc || !isWritten(doc)) throw new HttpError(409, `Some sections aren't written yet. Ask ${env.brandName} AI to finish them first.`, "not_finished");
  if (!chat.productId && !doc.listing) throw new HttpError(409, `It needs a store description and price. Ask ${env.brandName} AI to write the store listing.`, "no_listing");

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
