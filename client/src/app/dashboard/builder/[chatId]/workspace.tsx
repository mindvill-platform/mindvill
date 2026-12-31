"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Blocks } from "@/components/builder/blocks";
import { CheckIcon, ChevronIcon, CopyIcon, DoneIcon } from "@/components/dashboard/icons";
import { LogoMark } from "@/components/marketing/logo";
import { Working } from "@/components/ui/working";
import type { BuilderDetail, BuilderMessage, BuilderPart } from "@/lib/api";
import { brand } from "@/lib/brand";
import type { ProductDoc } from "@/lib/document";
import { ChatBar } from "../chat-bar";
import { MessageBox } from "../message-box";
import { Paused } from "../paused";
import { nextAsks } from "./next-asks";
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
  const [away, setAway] = useState(false); // scrolled up to read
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

  const box = useRef<HTMLTextAreaElement>(null);
  const last = detail.messages.at(-1);
  // Once an answer is finished, a few things worth asking next. They go when the creator starts typing.
  const asks = running || problem || text || last?.from !== "ai" ? [] : nextAsks(doc, detail.messages);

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
      <ChatBar chatId={id}>
        <h1 className="min-w-0 truncate text-center text-[0.95rem] font-semibold">{doc?.title ?? detail.chat.title}</h1>
      </ChatBar>
      {doc && (
        <div role="tablist" aria-label="Chat or product" className="flex shrink-0 rounded-xl border border-sand bg-paper p-1 lg:hidden">
          {tabButton("chat", "Chat")}
          {tabButton("product", "Product")}
        </div>
      )}

      <div className={`grid min-h-0 flex-1 gap-5 ${doc ? "lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]" : ""}`}>
        <section aria-label="Chat" className={`min-h-0 min-w-0 flex-col ${doc && tab === "product" ? "hidden lg:flex" : "flex"} ${doc ? "" : "mx-auto w-full max-w-3xl"}`}>
          <div className="relative flex min-h-0 flex-1 flex-col">
            <div
              ref={scroller}
              onScroll={(e) => {
                const el = e.currentTarget;
                following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
                setAway(!following.current);
              }}
              className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain pb-6 pr-1 pt-2"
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
            {away && (
              <button type="button" onClick={() => scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" })} aria-label="Go to the latest message" className="absolute bottom-3 left-1/2 grid h-9 w-9 -translate-x-1/2 animate-[pop_.2s_ease-out] place-items-center rounded-full border border-sand bg-paper shadow-lg hover:border-ink/25">
                <ChevronIcon width={18} height={18} />
              </button>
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
              {asks.length > 0 && (
                <ul aria-label="You could ask" className="-mx-1 mb-2.5 flex gap-2 overflow-x-auto px-1 [scrollbar-width:none]">
                  {asks.map((ask) => (
                    <li key={ask} className="shrink-0">
                      <button type="button" onClick={() => { setText(ask); box.current?.focus(); }} className="h-9 whitespace-nowrap rounded-full border border-sand bg-paper px-3.5 text-[0.82rem] font-medium hover:border-ink/25">{ask}</button>
                    </li>
                  ))}
                </ul>
              )}
              <MessageBox
                box={box}
                value={text}
                onChange={setText}
                label={`Message ${brand.ai}`}
                placeholder={doc ? "Ask for a change…" : "Reply…"}
                onStop={running ? () => void stop() : undefined}
                stopping={stopping}
              />
              <p className="mt-2 text-center text-xs text-dust">
                {running ? "A full product takes a few minutes. Every finished section is saved, even if you leave." : `${brand.ai} makes mistakes. Read everything before you sell it.${detail.today ? ` ${detail.today.usedPercent}% of today’s limit used.` : ""}`}
              </p>
            </form>
          ) : (
            <p className="shrink-0 rounded-2xl border border-dashed border-sand p-4 text-sm text-dust">
              {detail.allowed ? `${brand.ai} is closed right now. You can still download this product or put it in your store.` : (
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
    return <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-[1.4rem] rounded-br-md bg-sand/70 px-4 py-2.5">{message.parts[0]?.text}</p>;
  }
  if (message.from === "notice") return <p className="text-sm text-dust">{message.parts[0]?.text}</p>;
  const said = message.parts.filter((p) => p.type === "text").map((p) => p.text).join("\n\n");
  return (
    <div className="group animate-rise space-y-3 leading-relaxed">
      <p className="flex items-center gap-2 text-sm font-semibold"><LogoMark id={`mv-said-${message.id}`} className="h-5 w-5 shrink-0" /> {brand.ai}</p>
      {message.parts.map((part, i) =>
        part.type === "text" ? <Blocks key={i} text={part.text} /> : (
          <p key={i} className="flex items-baseline gap-2 text-sm text-dust">
            <DoneIcon width={15} height={15} strokeWidth={2.2} className="shrink-0 translate-y-0.5 text-leaf" />
            <span className="min-w-0 break-words">{part.text}</span>
          </p>
        ),
      )}
      {message.id > 0 && said && <CopyAnswer text={said} />}
    </div>
  );
}

function CopyAnswer({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return; // the browser said no: leave the button as it is
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <button type="button" onClick={() => void copy()} aria-label={copied ? "Copied" : "Copy this answer"} title="Copy" className="-ml-2 !mt-1 grid h-8 w-8 place-items-center rounded-lg text-dust hover:bg-sand/60 hover:text-ink">
      {copied ? <CheckIcon width={16} height={16} className="text-leaf" /> : <CopyIcon width={16} height={16} />}
    </button>
  );
}
