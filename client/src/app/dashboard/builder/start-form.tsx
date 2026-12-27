"use client";

import { useActionState, useRef, useState, type ComponentType, type SVGProps } from "react";
import { ArrowIcon, BookIcon, BulbIcon, CalendarIcon, ChatIcon, LayersIcon, ListIcon, PencilIcon, PlusIcon, ShuffleIcon } from "@/components/dashboard/icons";
import { Working } from "@/components/ui/working";
import { startChatAction, type StartState } from "./actions";

type Kind = { name: string; about: string; icon: ComponentType<SVGProps<SVGSVGElement>>; colour: string; start: string; ideas: string[] };

const KINDS: Kind[] = [
  { name: "Guide", about: "Teach something you know, step by step", icon: BookIcon, colour: "text-chip-blue", start: "A guide to ", ideas: [
    "A guide to starting a small chops business in Lagos with ₦50,000",
    "A guide to renting your first flat in Abuja without getting scammed",
    "A guide to growing peppers in sacks on a balcony",
    "A beginner’s guide to importing gadgets from China to Nigeria"] },
  { name: "Workbook", about: "Pages your buyers fill in themselves", icon: PencilIcon, colour: "text-chip-red", start: "A workbook that helps ", ideas: [
    "A budget workbook for people on a monthly salary",
    "A workbook that helps couples plan an owambe without debt",
    "A pricing workbook for hairdressers and make-up artists",
    "A WAEC essay practice workbook with sample answers"] },
  { name: "Planner", about: "Days, weeks and habits, laid out", icon: CalendarIcon, colour: "text-chip-amber", start: "A planner for ", ideas: [
    "A 30-day JAMB Biology study planner",
    "A one-month meal planner for a family of five, using market prices",
    "A 12-week ajo and savings planner",
    "A content planner for a small fashion brand"] },
  { name: "Templates", about: "Words and forms ready to copy", icon: LayersIcon, colour: "text-chip-violet", start: "A set of templates for ", ideas: [
    "50 WhatsApp messages that help a fashion vendor close sales",
    "Invoice and receipt wording for freelancers",
    "Polite messages for asking customers to pay what they owe",
    "Tenancy and handover checklists for small landlords"] },
  { name: "Find me an idea", about: "Not sure yet? Talk it through", icon: BulbIcon, colour: "text-chip-green", start: "I don't know what to sell. Help me find an idea. I'm good at ", ideas: [
    "I don't know what to sell. Help me find an idea",
    "I'm a nurse in Kano. What could I sell?",
    "I teach primary school. What would parents pay for?",
    "I bake at home on weekends. What could I sell online?"] },
];
// Before they pick a kind: one or two of each
const MIXED = [KINDS[4]!.ideas[0]!, KINDS[0]!.ideas[0]!, KINDS[3]!.ideas[0]!, KINDS[2]!.ideas[0]!, "A crochet pattern booklet for complete beginners", KINDS[1]!.ideas[0]!];
const EXTRAS = ["for complete beginners", "with examples in naira", "with a checklist at the end", "short enough to read in one sitting", "in simple English"];

const tool = "grid h-10 w-10 place-items-center rounded-xl border border-sand text-dust hover:border-ink/25 hover:text-ink";

export function StartForm() {
  const [state, action, pending] = useActionState<StartState, FormData>(startChatAction, {});
  const [text, setText] = useState("");
  const [kind, setKind] = useState<Kind | null>(null);
  const [adding, setAdding] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const turn = useRef(1);

  const put = (next: string) => {
    setText(next);
    // After React has put the words in: cursor at the end, ready to carry on typing
    requestAnimationFrame(() => {
      box.current?.focus();
      box.current?.setSelectionRange(next.length, next.length);
    });
  };
  const pick = (k: Kind) => {
    setKind(k);
    // Swap the opening words, but never wipe out something they typed
    if (!text.trim() || KINDS.some((o) => o.start.trim() === text.trim()) || KINDS.some((o) => o.ideas.includes(text)) || MIXED.includes(text)) put(k.start);
    else box.current?.focus();
  };
  const surprise = () => {
    // One of each kind in turn, or the next one of the kind they picked
    const from = kind ? kind.ideas : [0, 1, 2, 3].flatMap((n) => KINDS.map((k) => k.ideas[n]!));
    put(from[turn.current++ % from.length]!);
  };
  const add = (extra: string) => put(text.includes(extra) ? text : `${text.trimEnd().replace(/[.,]$/, "")}, ${extra}`);

  return (
    <form action={action}>
      <ul aria-label="What kind of product" className="flex flex-wrap justify-center gap-2 lg:grid lg:grid-cols-5 lg:gap-3">
        {KINDS.map((k, i) => (
          <li key={k.name} className="animate-rise" style={{ animationDelay: `${120 + i * 50}ms` }}>
            <button
              type="button"
              aria-pressed={kind === k}
              onClick={() => pick(k)}
              className={`group flex h-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left hover:-translate-y-0.5 lg:w-full lg:flex-col lg:items-start lg:gap-2.5 lg:p-4 ${kind === k ? "border-accent bg-accent/8" : "border-sand bg-paper hover:border-ink/25"}`}
            >
              <k.icon className={`${k.colour} transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110`} strokeWidth={2} />
              <span>
                <span className="block text-sm font-semibold">{k.name}</span>
                <span className="mt-1 hidden text-[0.8rem] leading-snug text-dust lg:block">{k.about}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="mx-auto mt-8 max-w-2xl sm:mt-14">
        {state.error && <p role="alert" className="mb-3 rounded-xl bg-clay/10 px-4 py-3 text-sm text-clay">{state.error}</p>}
        <div className="rounded-2xl border border-sand bg-paper p-3 shadow-[0_18px_50px_-30px_rgba(0,0,0,.5)] transition-[border-color,box-shadow] focus-within:border-accent/60 focus-within:shadow-[0_18px_60px_-28px_rgba(49,92,255,.55)]">
          <textarea
            ref={box}
            name="text"
            value={text}
            readOnly={pending}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia("(pointer: fine)").matches) {
                e.preventDefault();
                if (text.trim() && !pending) e.currentTarget.form?.requestSubmit();
              }
            }}
            rows={2}
            maxLength={4000}
            aria-label="What do you want to make?"
            placeholder="What do you want to make?"
            className="field-sizing-content block max-h-60 min-h-16 w-full resize-none bg-transparent px-1.5 py-1 text-base outline-none placeholder:text-dust"
          />
          {adding && (
            <ul aria-label="Add a detail" className="flex animate-[pop_.2s_ease-out] flex-wrap gap-1.5 px-1 pb-1 pt-2">
              {EXTRAS.map((extra) => (
                <li key={extra}>
                  <button type="button" disabled={!text.trim() || text.includes(extra)} onClick={() => add(extra)} className="rounded-lg bg-sand/50 px-2.5 py-1.5 text-[0.8rem] font-medium hover:bg-sand disabled:opacity-45">+ {extra}</button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-2 flex items-center gap-2">
            <button type="button" onClick={() => setAdding(!adding)} aria-expanded={adding} aria-label="Add a detail" title="Add a detail" className={tool}><PlusIcon className={`transition-transform duration-200 ${adding ? "rotate-45" : ""}`} /></button>
            <button type="button" onClick={surprise} aria-label="Surprise me" title="Surprise me with an idea" className={tool}><ShuffleIcon /></button>
            {text && !pending && <button type="button" onClick={() => put("")} className="h-10 px-2 text-sm font-medium text-dust hover:text-ink">Clear</button>}
            <span className="ml-auto" />
            {pending ? <Working say="Starting" className="h-10 pr-2" /> : (
              <button type="submit" disabled={!text.trim()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-45">
                Start building <ArrowIcon width={16} height={16} />
              </button>
            )}
          </div>
        </div>
        <ul key={kind?.name ?? "mixed"} aria-label="Ideas to start from" className="mt-4 flex flex-wrap justify-center gap-2">
          {(kind?.ideas ?? MIXED).map((idea, i) => {
            const Icon = kind?.icon ?? [BulbIcon, BookIcon, ChatIcon, CalendarIcon, ListIcon, PencilIcon][i]!;
            return (
              <li key={idea} className="animate-rise" style={{ animationDelay: `${i * 45}ms` }}>
                <button type="button" onClick={() => put(idea)} className="inline-flex items-center gap-2 rounded-xl border border-sand/80 px-3 py-2 text-left text-[0.82rem] text-dust hover:border-ink/25 hover:bg-paper hover:text-ink">
                  <Icon width={15} height={15} className="shrink-0" /> {idea}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </form>
  );
}
