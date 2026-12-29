"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Blocks } from "@/components/builder/blocks";
import { ArrowIcon, DoneIcon } from "@/components/dashboard/icons";
import { Working } from "@/components/ui/working";
import type { BuilderDetail, BuilderMessage, BuilderPart } from "@/lib/api";
import type { ProductDoc } from "@/lib/document";
import { Paused } from "../paused";
import { ProductPanel } from "./product-panel";

// Mirrors BuilderEvent in server/src/services/builder.ts
type Event =
  | { t: "text"; d: string }
  | { t: "working"; label: string }
  | { t: "step"; label: string }
  | { t: "section"; n: number; d: string; start?: true }
  | { t: "doc"; doc: ProductDoc; title: string }
  | { t: "notice"; text: string }
  | { t: "ping" }
  | { t: "done"; more: boolean; usedPercent: number }
  | { t: "error"; message: string; code: string };

type Problem = { message: string; code: string };
type Outcome = { end: "done"; more: boolean } | { end: "error"; problem: Problem; saved: boolean } | { end: "dropped" };
type Live = { parts: BuilderPart[]; working: string | null };
export type Writing = { n: number; text: string } | null;

const LIMITS = new Set(["daily_limit", "allowance_used"]); // said below the chat instead
const NOTHING: Live = { parts: [], working: null };
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function addPart(parts: BuilderPart[], type: BuilderPart["type"], text: string): BuilderPart[] {
  const last = parts.at(-1);
  return type === "text" && last?.type === "text" ? [...parts.slice(0, -1), { type, text: last.text + text }] : [...parts, { type, text }];
}

export function Workspace({ initial, storeName }: { initial: BuilderDetail; storeName: string | null }) {
  const router = useRouter();
  const [detail, setDetail] = useState(initial);
  const [doc, setDoc] = useState(initial.chat.doc);
  const [live, setLive] = useState<Live>(NOTHING);
  const [writing, setWriting] = useState<Writing>(null);
  const [asked, setAsked] = useState<string | null>(null); // sent, not yet back from the server
  const [running, setRunning] = useState(initial.chat.busy);
  const [stopping, setStopping] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [text, setText] = useState("");
  const [tab, setTab] = useState<"chat" | "product">("chat");
  const id = initial.chat.id;
  const usable = detail.allowed && detail.open;
  const mounted = useRef(true);

  const reload = useCallback(async () => {
    const res = await fetch(`/api/builder/${id}`).catch(() => null);
    if (!res?.ok) return null;
    const fresh = (await res.json()) as BuilderDetail;
    setDetail(fresh);
    setDoc(fresh.chat.doc);
    return fresh;
  }, [id]);

  /** One request: shows the answer as it arrives and says how it ended */
  const listen = useCallback(async (path: "messages" | "run", message?: string): Promise<Outcome> => {
    let saved = false;
    try {
      const res = await fetch(`/api/builder/${id}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        ...(message === undefined ? {} : { body: JSON.stringify({ text: message }) }),
      });
      if (!res.ok || !res.body || !res.headers.get("content-type")?.includes("ndjson")) {
        const body = await res.json().catch(() => null);
        if (res.status === 401) return { end: "error", saved, problem: { code: "signed_out", message: "You've been signed out. Refresh the page and log in again." } };
        const error = body?.error;
        return { end: "error", saved, problem: { code: error?.code ?? "error", message: error?.issues?.[0]?.message ?? error?.message ?? "Something went wrong. Try again." } };
      }
      saved = true;
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let rest = "";
      let outcome: Outcome | null = null;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = (rest + value).split("\n");
        rest = lines.pop()!;
        // Everything that arrived together is shown together, so long answers don't redraw letter by letter
        const events = lines.filter(Boolean).map((line) => JSON.parse(line) as Event);
        setLive((now) =>
          events.reduce<Live>((l, e) => {
            if (e.t === "text") return { parts: addPart(l.parts, "text", e.d), working: null };
            if (e.t === "working") return { ...l, working: e.label };
            if (e.t === "step") return { parts: addPart(l.parts, "step", e.label), working: null };
            return l;
          }, now),
        );
        if (events.some((e) => e.t === "section" || e.t === "doc")) {
          setWriting((now) =>
            events.reduce<Writing>((w, e) => {
              if (e.t === "section") return { n: e.n, text: e.start || w?.n !== e.n ? e.d : w.text + e.d };
              return e.t === "doc" ? null : w;
            }, now),
          );
        }
        for (const e of events) {
          if (e.t === "doc") setDoc(e.doc);
          if (e.t === "done") outcome = { end: "done", more: e.more };
          if (e.t === "error") outcome = { end: "error", saved, problem: { message: e.message, code: e.code } };
        }
      }
      return outcome ?? { end: "dropped" };
    } catch (error) {
      console.error("[builder]", error);
      return saved ? { end: "dropped" } : { end: "error", saved, problem: { code: "offline", message: "We couldn't reach the server. Check your connection and try again." } };
    }
  }, [id]);

  /** Runs until the answer is finished, carrying on when the server hands over or the line drops */
  const go = useCallback(
    async (first: "messages" | "run" | "wait", message?: string) => {
      setRunning(true);
      setProblem(null);
      let next = first;
      let sending = message;
      for (let round = 0; round < 40 && mounted.current; round++) {
        if (next === "wait") {
          // It's being written, but not to this page: check until it's done
          await pause(3000);
          const fresh = await reload();
          if (!fresh || fresh.chat.busy) {
            round -= fresh ? 1 : 0;
            continue;
          }
          setLive(NOTHING);
          setWriting(null);
          if (!fresh.chat.pending) break;
          next = "run";
        }
        const outcome = await listen(next, sending);
        if (outcome.end === "done") {
          if (!outcome.more) break;
          next = "run";
        } else if (outcome.end === "dropped" || (outcome.problem.code === "busy" && sending === undefined)) next = "wait";
        else if (outcome.problem.code === "nothing_pending") break;
        else {
          setProblem(outcome.problem);
          if (sending !== undefined && !outcome.saved) setText(sending); // give their words back
          break;
        }
        sending = undefined;
      }
      if (!mounted.current) return;
      const fresh = await reload();
      if (fresh) setLive(NOTHING);
      setAsked(null);
      setWriting(null);
      setRunning(false);
      setStopping(false);
    },
    [listen, reload],
  );

  // A new chat arrives with its question unanswered, and one left midway carries on
  const begun = useRef(false);
  useEffect(() => {
    mounted.current = true;
    if (!begun.current && (initial.chat.busy || (initial.chat.pending && initial.allowed && initial.open && !initial.paused))) {
      begun.current = true;
       
      void go(initial.chat.busy ? "wait" : "run");
    }
    return () => {
      mounted.current = false;
    };
  }, [go, initial]);

  const send = () => {
    const message = text.trim();
    if (!message || running) return;
    setAsked(message);
    setText("");
    void go("messages", message);
  };
  const stop = async () => {
    setStopping(true);
    await fetch(`/api/builder/${id}/stop`, { method: "POST" }).catch(() => setStopping(false));
  };

  // Follow the conversation down, unless they've scrolled up to read
  const scroller = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  useEffect(() => {
    if (following.current) scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [detail.messages, live, asked, problem, running, tab]);

  const tabButton = (name: "chat" | "product", label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === name}
      onClick={() => setTab(name)}
      className={`h-9 flex-1 rounded-lg text-sm font-semibold ${tab === name ? "bg-sand/70 text-ink" : "text-dust"}`}
    >
      {label}
    </button>
  );

  return (
    <div className="-mb-10 flex h-[calc(100dvh-10.5rem)] min-h-[26rem] flex-col gap-3 lg:-mb-6 lg:h-[calc(100dvh-4.5rem)]">
      <div className="flex min-w-0 items-center gap-3">
        <Link href="/dashboard/builder" aria-label="Back to all products in progress" className="shrink-0 text-sm text-dust hover:text-ink">
          ← <span className="hidden sm:inline">All</span>
        </Link>
        <h1 className="font-display min-w-0 truncate text-xl font-medium">{doc?.title ?? detail.chat.title}</h1>
      </div>
      {doc && (
        <div role="tablist" aria-label="Chat or product" className="flex shrink-0 rounded-xl border border-sand bg-paper p-1 lg:hidden">
          {tabButton("chat", "Chat")}
          {tabButton("product", "Product")}
        </div>
      )}

      <div className={`grid min-h-0 flex-1 gap-5 ${doc ? "lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]" : ""}`}>
        <section aria-label="Chat" className={`min-h-0 flex-col ${doc && tab === "product" ? "hidden lg:flex" : "flex"} ${doc ? "" : "mx-auto w-full max-w-3xl"}`}>
          <div
            ref={scroller}
            onScroll={(e) => {
              const el = e.currentTarget;
              following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
            }}
            className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain pb-6 pr-1"
          >
            {detail.messages.map((m) => <Message key={m.id} message={m} />)}
            {asked !== null && <Message message={{ id: -1, from: "creator", parts: [{ type: "text", text: asked }] }} />}
            {live.parts.length > 0 && <Message message={{ id: -2, from: "ai", parts: live.parts }} />}
            {running && (
              <Working label={stopping ? "Stopping" : live.working} say="Thinking" />
            )}
            {problem && !(detail.paused && LIMITS.has(problem.code)) && (
              <div role="alert" className="rounded-2xl bg-clay/10 px-4 py-3 text-sm text-clay">
                <p>{problem.message}</p>
                {detail.chat.pending && !running && usable && !detail.paused && (
                  <button type="button" onClick={() => void go("run")} className="mt-2 font-semibold underline underline-offset-2">Try again</button>
                )}
              </div>
            )}
          </div>

          {usable && detail.paused && !running ? (
            <Paused access={detail} />
          ) : usable ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
              className="shrink-0"
            >
              <div className="flex items-end gap-2 rounded-2xl border border-sand bg-paper p-2 pl-4 transition-[border-color,box-shadow] focus-within:border-accent/60 focus-within:shadow-[0_18px_60px_-28px_rgba(49,92,255,.55)]">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia("(pointer: fine)").matches) {
                      e.preventDefault();
                      send();
                    }
                  }}
                  rows={1}
                  maxLength={4000}
                  aria-label="Message the AI"
                  placeholder={doc ? "Ask for a change…" : "Reply…"}
                  className="field-sizing-content max-h-40 min-h-11 flex-1 resize-none bg-transparent py-2.5 text-base outline-none placeholder:text-dust/70"
                />
                {running ? (
                  <button type="button" onClick={stop} disabled={stopping} className="h-11 shrink-0 rounded-xl border border-sand px-4 text-sm font-semibold hover:bg-sand/50 disabled:opacity-50">Stop</button>
                ) : (
                  <button type="submit" disabled={!text.trim()} aria-label="Send" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white hover:bg-brand-dark disabled:opacity-40">
                    <ArrowIcon className="-rotate-90" />
                  </button>
                )}
              </div>
              <p className="mt-2 text-center text-xs text-dust">
                {running ? "A full product takes a few minutes. Every finished section is saved, even if you leave." : `AI makes mistakes. Read everything before you sell it.${detail.today ? ` ${detail.today.usedPercent}% of today’s AI used.` : ""}`}
              </p>
            </form>
          ) : (
            <p className="shrink-0 rounded-2xl border border-dashed border-sand p-4 text-sm text-dust">
              {detail.allowed ? "The builder is closed right now. You can still download this product or put it in your store." : (
                <>To keep building, <Link href="/dashboard/pro" className="font-semibold text-accent">go back on Pro</Link>. You can still download this product or put it in your store.</>
              )}
            </p>
          )}
        </section>

        {doc && (
          <ProductPanel
            className={tab === "chat" ? "hidden lg:flex" : "flex"}
            chatId={id}
            doc={doc}
            writing={writing}
            running={running}
            product={detail.chat.product}
            storeName={storeName}
            onCreated={(productId) => router.push(`/dashboard/products/${productId}?from=builder`)}
            onUpdated={reload}
          />
        )}
      </div>
    </div>
  );
}

function Message({ message }: { message: BuilderMessage }) {
  if (message.from === "creator") {
    return <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-[1.25rem] rounded-br-md bg-sand/70 px-4 py-2.5">{message.parts[0]?.text}</p>;
  }
  if (message.from === "notice") return <p className="text-sm text-dust">{message.parts[0]?.text}</p>;
  return (
    <div className="animate-rise space-y-3 leading-relaxed">
      {message.parts.map((part, i) =>
        part.type === "text" ? <Blocks key={i} text={part.text} /> : (
          <p key={i} className="flex items-baseline gap-2 text-sm text-dust">
            <DoneIcon width={15} height={15} strokeWidth={2.2} className="shrink-0 translate-y-0.5 text-leaf" />
            <span className="min-w-0 break-words">{part.text}</span>
          </p>
        ),
      )}
    </div>
  );
}
