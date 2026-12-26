"use client";

import { useState } from "react";
import { CheckIcon, LockIcon } from "@/components/dashboard/icons";
import { feeBreakdown } from "@/lib/fees";
import { formatNaira } from "@/lib/money";
import type { PublicFees } from "@/lib/public-fees";
import { Tilt } from "./motion";
import { SAMPLE_STORE, SAMPLES, SampleCover } from "./samples";

/** A store in miniature. Press anything on it and see what the seller would make. */
export function HeroStore({ fees, host }: { fees: PublicFees; host: string }) {
  const [at, setAt] = useState(0);
  const picked = SAMPLES[at]!;
  const net = feeBreakdown(picked.price, fees.config, "creator", false, fees.processing).creatorNet;
  return (
    <Tilt max={3} className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div aria-hidden="true" className="absolute -right-10 -top-12 h-56 w-56 rounded-full bg-brand sm:-right-16 sm:-top-16 sm:h-80 sm:w-80" />
      <div className="relative rounded-2xl bg-white shadow-[0_40px_80px_-32px_rgba(11,18,48,.45)] ring-1 ring-ice lg:mr-6">
        <div className="flex items-center gap-2 border-b border-ice px-5 py-3 text-xs text-slate-ink">
          <LockIcon width={12} height={12} /> <span className="min-w-0 truncate">{host}/creator/{SAMPLE_STORE.slug}</span>
          <span className="ml-auto shrink-0 rounded-full bg-mist px-2 py-0.5 font-medium">Example</span>
        </div>
        <div className="flex items-center gap-4 px-5 pb-4 pt-5">
          <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-night font-headline text-lg text-white dark:bg-brand">{SAMPLE_STORE.initials}</span>
          <div className="text-left">
            <p className="font-headline text-2xl leading-tight text-night">{SAMPLE_STORE.name}</p>
            <p className="text-sm text-slate-ink">{SAMPLE_STORE.about}</p>
          </div>
        </div>
        <ul className="px-3 pb-3">
          {SAMPLES.slice(0, 4).map((s, i) => (
            <li key={s.id}>
              <button type="button" data-hero={s.id} aria-pressed={at === i} onClick={() => setAt(i)} className={`flex w-full items-center gap-3.5 rounded-xl p-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-brand ${at === i ? "bg-mist" : "hover:bg-frost"}`}>
                <SampleCover id={s.id} className="h-13 w-17! shrink-0 rounded-lg" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-night">{s.title}</span>
                  <span className="block text-sm text-slate-ink">{s.kind}</span>
                </span>
                <span className="tabular shrink-0 pr-1 font-semibold text-night">{formatNaira(s.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div key={picked.id} aria-live="polite" className="relative ml-auto mr-2 mt-[-.6rem] w-[17.5rem] animate-[pop_.45s_cubic-bezier(.2,.8,.2,1)] rounded-2xl bg-night p-4 text-left text-white shadow-2xl ring-1 ring-white/10 sm:-mr-2 lg:mr-0">
        <p className="flex items-center gap-2 text-sm text-white/70"><span className="grid h-5 w-5 place-items-center rounded-full bg-brand text-white"><CheckIcon width={12} height={12} strokeWidth={3} /></span> {picked.title}, paid</p>
        <p className="mt-3 font-headline text-3xl leading-none">{formatNaira(net)}</p>
        <p className="mt-1.5 text-sm text-white/70">your share, after fees</p>
      </div>
    </Tilt>
  );
}
