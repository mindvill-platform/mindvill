"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, DownloadIcon, LockIcon } from "@/components/dashboard/icons";
import { feeBreakdown } from "@/lib/fees";
import { formatNaira } from "@/lib/money";
import type { PublicFees } from "@/lib/public-fees";
import { SAMPLE_STORE, SAMPLES, SampleCover, type Sample } from "./samples";

const KINDS = [["All", "All"], ["Service", "Services"], ["Digital product", "Digital products"]] as const;
type Stage = "look" | "paying" | "done";

/** A pretend store that visitors can buy from. Nothing is sent anywhere. */
export function DemoStore({ fees, host }: { fees: PublicFees; host: string }) {
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>("All");
  const [item, setItem] = useState<Sample | null>(null);
  const [stage, setStage] = useState<Stage>("look");
  const [downloaded, setDownloaded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (item) heading.current?.focus({ preventScroll: true });
  }, [item, stage]);

  const open = (next: Sample, from: HTMLButtonElement) => {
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
      <div className="overflow-hidden rounded-2xl bg-white text-night shadow-[0_40px_80px_-40px_rgba(11,18,48,.5)] ring-1 ring-ice">
        <div className="flex items-center gap-3 border-b border-ice bg-mist px-4 py-2.5">
          <span aria-hidden="true" className="flex gap-1.5">{[0, 1, 2].map((n) => <span key={n} className="h-2.5 w-2.5 rounded-full bg-tide/60" />)}</span>
          <span className="mx-auto flex min-w-0 items-center gap-2 rounded-md bg-white px-4 py-1.5 text-xs text-slate-ink sm:px-10">
            <LockIcon width={12} height={12} /> <span className="truncate">{host}/creator/{SAMPLE_STORE.slug}</span>
          </span>
          <span className="rounded-full bg-night px-2.5 py-1 text-[0.7rem] font-semibold text-white dark:bg-brand">Demo</span>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] lg:h-[33rem] lg:grid-cols-[15rem_1fr]">
          <div className="flex items-center gap-4 border-b border-ice p-5 lg:block lg:border-b-0 lg:border-r lg:p-7">
            <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-night font-headline text-xl text-white dark:bg-brand lg:h-20 lg:w-20 lg:text-3xl">{SAMPLE_STORE.initials}</span>
            <div>
              <p className="font-headline text-2xl leading-tight lg:mt-5 lg:text-3xl">{SAMPLE_STORE.name}</p>
              <p className="mt-0.5 text-sm text-slate-ink lg:mt-2">{SAMPLE_STORE.about}</p>
            </div>
          </div>

          <div className="relative min-h-[30rem] min-w-0 lg:min-h-0">
            {!item || !sale ? (
              <div className="flex h-full flex-col p-5 lg:p-7">
                <div role="group" aria-label="Show" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                  {KINDS.map(([k, label]) => (
                    <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium transition-colors ${kind === k ? "bg-night text-white dark:bg-brand" : "bg-mist text-slate-ink hover:bg-ice"}`}>{label}</button>
                  ))}
                </div>
                <ul className="mt-4 grid grid-cols-2 content-start gap-3 sm:grid-cols-3 sm:gap-4 lg:overflow-y-auto">
                  {SAMPLES.filter((i) => kind === "All" || i.kind === kind).map((i, n) => (
                    <li key={i.id} className="animate-[pop_.35s_ease-out_both]" style={{ animationDelay: `${n * 40}ms` }}>
                      <button type="button" data-item={i.id} onClick={(e) => open(i, e.currentTarget)} className="group w-full rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                        <SampleCover id={i.id} className="h-28 rounded-xl transition-transform duration-300 group-hover:-translate-y-1 sm:h-34" />
                        <span className="mt-2.5 block text-sm font-medium leading-snug">{i.title}</span>
                        <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-sm"><span className="tabular font-semibold">{formatNaira(i.price)}</span><span className="text-slate-ink">{i.kind === "Service" ? "Service" : "Digital"}</span></span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div key={stage} className="flex h-full flex-col p-5 lg:p-7">
                <button type="button" onClick={close} className="self-start text-sm font-semibold text-harbour hover:underline">← Back to the store</button>
                <div className="mt-4 grid flex-1 content-center items-center gap-6 sm:grid-cols-2 sm:gap-8">
                  <SampleCover id={item.id} className="h-48 rounded-2xl sm:h-72" />
                  <div aria-live="polite">
                    {stage === "done" ? (
                      <div className="animate-[pop_.4s_ease-out]">
                        <span className="grid h-12 w-12 place-items-center rounded-full bg-[#1f9d74] text-white"><CheckIcon width={26} height={26} strokeWidth={2.5} /></span>
                        <h3 ref={heading} tabIndex={-1} className="mt-4 font-headline text-4xl leading-tight outline-none">Payment received</h3>
                        {item.kind === "Service" ? (
                          <>
                            <p className="mt-2 text-slate-ink">Your client has paid before you start. They see the message you wrote for them:</p>
                            <blockquote className="mt-4 rounded-xl border border-ice bg-frost p-4">
                              <p className="text-sm font-semibold">What happens next</p>
                              <p className="mt-1 leading-relaxed text-slate-ink">{item.next}</p>
                            </blockquote>
                          </>
                        ) : (
                          <>
                            <p className="mt-2 text-slate-ink">Your buyer gets the file straight away. There’s nothing for you to send.</p>
                            <button type="button" onClick={() => setDownloaded(true)} className="mt-5 inline-flex h-12 items-center gap-2 rounded-full bg-night px-6 text-sm font-semibold text-white hover:bg-night-soft dark:bg-brand dark:hover:bg-brand-dark">
                              {downloaded ? <CheckIcon /> : <DownloadIcon />} {downloaded ? "Saved (not really, it’s a demo)" : "Download"}
                            </button>
                            <p className="mt-3 break-all text-xs text-slate-ink">{item.file}</p>
                          </>
                        )}
                      </div>
                    ) : (
                      <>
                        <p className="text-sm font-medium text-slate-ink">{item.kind}</p>
                        <h3 ref={heading} tabIndex={-1} className="mt-1 font-headline text-4xl leading-[1.05] outline-none">{item.title}</h3>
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
        <div role="status" className="mx-auto mt-4 max-w-sm animate-[pop_.5s_.35s_cubic-bezier(.2,.9,.3,1.2)_both] rounded-2xl bg-night p-5 ring-1 ring-white/10 text-white shadow-2xl lg:absolute lg:-bottom-10 lg:-right-6 lg:mt-0 lg:w-80">
          <p className="text-sm text-white/70">On your phone, at the same moment</p>
          <p className="mt-1 font-headline text-3xl leading-tight">You made {formatNaira(sale.creatorNet)}</p>
          <p className="mt-1 text-sm text-white/70">{formatNaira(item.price)} sale, after the {formatNaira(sale.platformFee)} platform fee and about {formatNaira(sale.processingFee)} for payment processing.</p>
        </div>
      )}
    </div>
  );
}
