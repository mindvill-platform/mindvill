"use client";

import Link from "next/link";
import { useActionState, useRef, useState, type ComponentType, type ReactNode, type SVGProps } from "react";
import {
  BoxIcon, BulbIcon, CalendarIcon, ChartIcon, ChatIcon, LayersIcon, PencilIcon, PlusIcon, ProgressIcon, ShareIcon, ShuffleIcon, StoreIcon,
} from "@/components/dashboard/icons";
import { Working } from "@/components/ui/working";
import type { BuilderIdea } from "@/lib/api";
import { brand } from "@/lib/brand";
import { startChatAction, type StartState } from "./actions";
import { MessageBox } from "./message-box";

const ICONS: Record<BuilderIdea["icon"], ComponentType<SVGProps<SVGSVGElement>>> = {
  resume: ProgressIcon, store: StoreIcon, best: ChartIcon, write: PencilIcon, season: CalendarIcon, topic: BulbIcon, service: BoxIcon, free: ShareIcon, step: LayersIcon, ask: ChatIcon,
};
const PER_PAGE = 3; // as in server/src/services/builder-ideas.ts

const KINDS = [
  { name: "Guide", start: "A guide to ", ask: "Make it a guide." },
  { name: "Workbook", start: "A workbook that helps ", ask: "Make it a workbook." },
  { name: "Planner", start: "A planner for ", ask: "Make it a planner." },
  { name: "Checklist", start: "A checklist for ", ask: "Make it a checklist." },
  { name: "Templates", start: "A set of templates for ", ask: "Make it a set of templates." },
];
const DETAILS = ["For complete beginners.", "Use examples in naira.", "Keep it short.", "Use simple English."];
const chip = "rounded-full bg-sand/50 px-3 py-1.5 text-[0.82rem] font-medium hover:bg-sand disabled:opacity-45";

/** The start of a chat. children is the greeting, which makes way for their message once it's sent. */
export function StartForm({ ideas, storeName, children }: { ideas: BuilderIdea[]; storeName: string | null; children: ReactNode }) {
  const [state, action, pending] = useActionState<StartState, FormData>(startChatAction, {});
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  const [page, setPage] = useState(0);
  const box = useRef<HTMLTextAreaElement>(null);
  const pages = Math.ceil(ideas.length / PER_PAGE);

  const put = (next: string) => {
    setText(next);
    // After React has put the words in: cursor at the end, ready to carry on typing
    requestAnimationFrame(() => {
      box.current?.focus();
      box.current?.setSelectionRange(next.length, next.length);
    });
  };
  const add = (sentence: string, instead: string[] = []) => {
    let rest = text;
    for (const other of instead) rest = rest.replace(other, "");
    rest = rest.replace(/\s+/g, " ").trim();
    if (rest.includes(sentence)) return;
    put(`${rest}${/[.!?]$/.test(rest) ? "" : "."} ${sentence}`);
  };
  const kind = (k: (typeof KINDS)[number]) => {
    if (!text.trim() || KINDS.some((o) => o.start.trim() === text.trim())) put(k.start);
    else add(k.ask, KINDS.map((o) => o.ask));
  };

  return (
    <form action={action} className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col lg:justify-center lg:pb-[6dvh]">
      {pending ? (
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto pt-6">
          <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-[1.25rem] rounded-br-md bg-sand/70 px-4 py-2.5">{text}</p>
          <Working say="Starting" />
        </div>
      ) : (
        // On a phone the ideas sit just above the box, near the thumb. On a laptop they go under it.
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain lg:contents">
          <div className="my-auto py-4 lg:my-0 lg:pb-8">{children}</div>
          {ideas.length > 0 && (
            <section aria-label="Ideas for you" className={`shrink-0 pb-3 lg:order-last lg:block lg:pb-0 lg:pt-8 ${text || adding ? "hidden" : ""}`}>
              <div className="mb-1 flex items-center justify-between gap-3 px-3 text-xs text-dust lg:mb-2.5 lg:px-1">
                <h2 className="min-w-0 truncate">Picked for {storeName ?? "you"}</h2>
                {pages > 1 && (
                  <button type="button" onClick={() => setPage((page + 1) % pages)} className="-my-1 inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 font-medium hover:bg-sand/60 hover:text-ink">
                    <ShuffleIcon width={14} height={14} /> Other ideas
                  </button>
                )}
              </div>
              <ul key={page} className="grid gap-0.5 lg:grid-cols-3 lg:gap-3">
                {ideas.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((idea, i) => (
                  <li key={idea.id} className="min-w-0 animate-rise" style={{ animationDelay: `${i * 60}ms` }}><IdeaCard idea={idea} onPick={put} /></li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <div className="shrink-0">
        {state.error && !pending && <p role="alert" className="mb-3 rounded-xl bg-clay/10 px-4 py-3 text-sm text-clay">{state.error}</p>}
        <MessageBox
          box={box}
          value={text}
          onChange={setText}
          disabled={pending}
          label="What do you want to make?"
          placeholder="What do you want to make?"
          panel={adding && (
            <div className="animate-[pop_.2s_ease-out] space-y-2 px-1.5 pb-2 pt-1">
              <ul aria-label="What kind of product" className="flex flex-wrap gap-1.5">
                {KINDS.map((k) => <li key={k.name}><button type="button" onClick={() => kind(k)} className={chip}>{k.name}</button></li>)}
              </ul>
              <ul aria-label="Details" className="flex flex-wrap gap-1.5">
                {DETAILS.map((d) => <li key={d}><button type="button" disabled={!text.trim() || text.includes(d)} onClick={() => add(d)} className={chip}>{d.replace(/\.$/, "")}</button></li>)}
              </ul>
            </div>
          )}
          tools={
            <>
              <button type="button" onClick={() => setAdding(!adding)} aria-expanded={adding} aria-label="Choose a kind or add a detail" title="Choose a kind or add a detail" className="grid h-10 w-10 place-items-center rounded-full border border-sand text-dust hover:border-ink/25 hover:text-ink">
                <PlusIcon className={`transition-transform duration-200 ${adding ? "rotate-45" : ""}`} />
              </button>
              {text && !pending && <button type="button" onClick={() => put("")} className="h-10 px-2 text-sm font-medium text-dust hover:text-ink">Clear</button>}
            </>
          }
        />
        <p className="mt-2 px-2 text-center text-xs text-dust">{brand.ai} runs on a model from OpenAI, so leave out passwords and customers&apos; details.</p>
      </div>
    </form>
  );
}

function IdeaCard({ idea, onPick }: { idea: BuilderIdea; onPick: (text: string) => void }) {
  const Icon = ICONS[idea.icon];
  const look = "group flex h-full w-full items-start gap-3 rounded-2xl border border-transparent px-3 py-2 text-left hover:border-sand hover:bg-paper lg:flex-col lg:gap-2.5 lg:border-sand lg:bg-paper lg:p-4 lg:hover:border-ink/25";
  const inside = (
    <>
      <Icon width={18} height={18} className="mt-0.5 shrink-0 text-accent" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[0.92rem] font-medium leading-snug lg:line-clamp-3">{idea.label}</span>
        <span className="mt-0.5 line-clamp-1 text-xs leading-snug text-dust lg:mt-1.5 lg:line-clamp-3">{idea.why}</span>
      </span>
    </>
  );
  if (idea.chatId) return <Link href={`/dashboard/builder/${idea.chatId}`} className={look}>{inside}</Link>;
  return <button type="button" onClick={() => onPick(idea.text!)} className={look}>{inside}</button>;
}
