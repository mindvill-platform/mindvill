"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import book from "@/assets/book.webp";
import { CheckIcon, DownloadIcon, LockIcon } from "@/components/dashboard/icons";
import { feeBreakdown } from "@/lib/fees";
import { formatNaira } from "@/lib/money";
import type { PublicFees } from "@/lib/public-fees";

type Item = { id: string; kind: string; title: string; price: number; about: string; file: string; tint: string; cover: "book" | string };

const ITEMS: Item[] = [
  { id: "blueprint", kind: "Ebooks", title: "The Digital Commerce Blueprint", price: 500_000, about: "A step-by-step guide to turning a skill into something people can buy.", file: "digital-commerce-blueprint.pdf", tint: "#dbe8ff", cover: "book" },
  { id: "jamb", kind: "Study", title: "JAMB Maths practice pack", price: 250_000, about: "300 practice questions with worked answers, written by a teacher.", file: "jamb-maths-practice.pdf", tint: "#e2f6f3", cover: "√x" },
  { id: "chops", kind: "Templates", title: "Small chops costing sheet", price: 150_000, about: "Type in today’s market prices and see what to charge per plate.", file: "small-chops-costing.xlsx", tint: "#fff0dc", cover: "₦÷" },
  { id: "flyers", kind: "Templates", title: "Owambe flyer templates", price: 350_000, about: "12 party flyers you can edit on your phone.", file: "owambe-flyers.zip", tint: "#ffe6df", cover: "Aso" },
  { id: "beats", kind: "Audio", title: "Afrobeats drum kit", price: 800_000, about: "Log drums, shekere and percussion loops, ready for your next beat.", file: "afrobeats-drum-kit.zip", tint: "#e9e4ff", cover: "♫" },
  { id: "crochet", kind: "Ebooks", title: "Crochet a bucket hat", price: 200_000, about: "A beginner’s pattern with a photo for every step.", file: "bucket-hat-pattern.pdf", tint: "#fbe4f0", cover: "∞" },
];
const KINDS = ["All", ...new Set(ITEMS.map((i) => i.kind))];
type Stage = "look" | "paying" | "done";

/** A pretend store that visitors can buy from. Nothing is sent anywhere. */
export function DemoStore({ fees, host }: { fees: PublicFees; host: string }) {
  const [kind, setKind] = useState("All");
  const [item, setItem] = useState<Item | null>(null);
  const [stage, setStage] = useState<Stage>("look");
  const [downloaded, setDownloaded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (item) heading.current?.focus({ preventScroll: true });
  }, [item, stage]);

  const open = (next: Item, from: HTMLButtonElement) => {
    opener.current = from;
    setItem(next);
    setStage("look");
    setDownloaded(false);
  };
  const close = () => {
    clearTimeout(timer.current);
    setItem(null);
    // The list comes back first, then focus returns to the product that was opened
    const id = opener.current?.dataset.item;
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-item="${id}"]`)?.focus({ preventScroll: true }));
  };
  const pay = () => {
    setStage("paying");
    timer.current = setTimeout(() => setStage("done"), 1300);
  };
  const sale = item && feeBreakdown(item.price, fees.config, "creator", false, fees.processing);

  return (
    <div className="relative">
      <div className="overflow-hidden rounded-2xl bg-white text-night shadow-[0_40px_90px_-30px_rgba(11,22,43,.55)] ring-1 ring-night/10">
        <div className="flex items-center gap-3 bg-[#101f3c] px-4 py-3">
          <span aria-hidden="true" className="flex gap-1.5">
            {["#f57f62", "#f3c969", "#4fc3d9"].map((c) => <span key={c} className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />)}
          </span>
          <span className="mx-auto flex min-w-0 items-center gap-2 rounded-md bg-snow/10 px-4 py-1.5 text-xs text-white/80 sm:px-10">
            <LockIcon width={12} height={12} /> <span className="truncate">{host}/creator/ada-studio</span>
          </span>
          <span className="rounded-full bg-teal/20 px-2.5 py-1 text-[0.68rem] font-semibold text-teal">Demo</span>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] lg:h-[33rem] lg:grid-cols-[15rem_1fr]">
          <div className="flex items-center gap-4 border-b border-ice/70 p-5 lg:block lg:border-b-0 lg:border-r lg:p-7">
            <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-teal via-brand to-coral font-headline text-xl font-bold text-white lg:h-20 lg:w-20 lg:text-3xl">AS</span>
            <div>
              <p className="font-headline text-xl font-bold lg:mt-5 lg:text-2xl">Ada Studio</p>
              <p className="mt-0.5 text-sm text-slate-ink lg:mt-2">Guides and templates from Enugu.</p>
            </div>
          </div>

          <div className="relative min-h-[30rem] min-w-0 lg:min-h-0">
            {!item || !sale ? (
              <div className="flex h-full flex-col p-5 lg:p-7">
                <div role="group" aria-label="Filter products" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                  {KINDS.map((k) => (
                    <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium transition-colors ${kind === k ? "bg-night text-white dark:bg-brand" : "bg-mist text-slate-ink hover:bg-ice"}`}>{k}</button>
                  ))}
                </div>
                <ul className="mt-4 grid grid-cols-2 content-start gap-3 sm:grid-cols-3 sm:gap-4 lg:overflow-y-auto">
                  {ITEMS.filter((i) => kind === "All" || i.kind === kind).map((i, n) => (
                    <li key={i.id} className="animate-[pop_.35s_ease-out_both]" style={{ animationDelay: `${n * 40}ms` }}>
                      <button type="button" data-item={i.id} onClick={(e) => open(i, e.currentTarget)} className="group w-full rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                        <Cover item={i} className="h-32 transition-transform duration-300 group-hover:-translate-y-1 sm:h-36" />
                        <span className="mt-2.5 block text-sm font-medium leading-snug">{i.title}</span>
                        <span className="mt-0.5 block font-headline font-bold">{formatNaira(i.price)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div key={stage} className="flex h-full flex-col p-5 lg:p-7">
                <button type="button" onClick={close} className="self-start text-sm font-semibold text-harbour hover:underline">← All products</button>
                <div className="mt-4 grid flex-1 content-center items-center gap-6 sm:grid-cols-2 sm:gap-8">
                  <Cover item={item} className="h-48 sm:h-72" large />
                  <div aria-live="polite">
                    {stage === "done" ? (
                      <div className="animate-[pop_.4s_ease-out]">
                        <span className="grid h-12 w-12 place-items-center rounded-full bg-[#1f9d74] text-white"><CheckIcon width={26} height={26} strokeWidth={2.5} /></span>
                        <h3 ref={heading} tabIndex={-1} className="mt-4 font-headline text-3xl font-bold leading-tight outline-none">Payment received</h3>
                        <p className="mt-2 text-slate-ink">Your buyer gets the file straight away. You don’t have to send anything.</p>
                        <button type="button" onClick={() => setDownloaded(true)} className="mt-5 inline-flex h-12 items-center gap-2 rounded-full bg-night px-6 text-sm font-semibold text-white hover:bg-night-soft dark:bg-brand dark:hover:bg-brand-dark">
                          {downloaded ? <CheckIcon /> : <DownloadIcon />} {downloaded ? "Saved (not really, it’s a demo)" : "Download"}
                        </button>
                        <p className="mt-3 break-all text-xs text-slate-ink">{item.file}</p>
                      </div>
                    ) : (
                      <>
                        <p className="text-sm font-medium text-harbour">{item.kind}</p>
                        <h3 ref={heading} tabIndex={-1} className="mt-1 font-headline text-3xl font-bold leading-[1.08] outline-none">{item.title}</h3>
                        <p className="mt-3 text-slate-ink">{item.about}</p>
                        <button type="button" onClick={pay} disabled={stage === "paying"} className="mt-6 inline-flex h-12 min-w-44 items-center justify-center gap-2 rounded-full bg-brand px-7 font-semibold text-white transition-colors hover:bg-brand-dark disabled:bg-brand-dark">
                          {stage === "paying" ? <><span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Paying…</> : `Pay ${formatNaira(item.price)}`}
                        </button>
                        <p className="mt-3 text-xs text-slate-ink">It’s a demo. No money moves.</p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* What the seller sees at the same moment */}
      {item && sale && stage === "done" && (
        <div role="status" className="mx-auto mt-4 max-w-sm animate-[pop_.5s_.35s_cubic-bezier(.2,.9,.3,1.2)_both] rounded-2xl border border-white/15 bg-night p-4 text-white shadow-2xl lg:absolute lg:-bottom-10 lg:-right-6 lg:mt-0 lg:w-80">
          <p className="text-xs font-medium text-teal">On the seller’s phone</p>
          <p className="mt-1 font-headline text-xl font-bold">You made {formatNaira(sale.creatorNet)}</p>
          <p className="mt-1 text-sm text-white/70">{formatNaira(item.price)} sale, after the {formatNaira(sale.platformFee)} platform fee and about {formatNaira(sale.processingFee)} for payment processing.</p>
        </div>
      )}
    </div>
  );
}

function Cover({ item, className, large = false }: { item: Item; className: string; large?: boolean }) {
  return (
    <span aria-hidden="true" className={`relative grid w-full place-items-center overflow-hidden rounded-xl ${className}`} style={{ background: item.tint } as CSSProperties}>
      {item.cover === "book" ? (
        <Image src={book} alt="" sizes={large ? "260px" : "120px"} className="absolute inset-0 m-auto h-[88%] w-auto object-contain drop-shadow-[0_10px_14px_rgba(11,22,43,.35)]" />
      ) : (
        <>
          <span className="absolute -right-6 -top-8 h-24 w-24 rounded-full bg-snow/50" />
          <span className="absolute -bottom-10 -left-4 h-24 w-24 rounded-full border-[10px] border-white/50" />
          <span className={`relative font-headline font-extrabold text-coal ${large ? "text-7xl" : "text-4xl"}`}>{item.cover}</span>
        </>
      )}
    </span>
  );
}
