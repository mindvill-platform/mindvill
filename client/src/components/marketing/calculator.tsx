"use client";

import { useState } from "react";
import { feeBreakdown } from "@/lib/fees";
import { formatAmount } from "@/lib/money";
import type { PublicFees } from "@/lib/public-fees";

// Naira. Close together at the low end, where most digital products are priced; services sit higher up.
const PRICES = [500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 5000, 6000, 7500, 10_000, 12_500, 15_000, 20_000, 25_000, 35_000, 50_000, 75_000, 100_000, 150_000, 250_000, 500_000];

export function Calculator({ fees }: { fees: PublicFees }) {
  const [at, setAt] = useState(PRICES.indexOf(5000));
  const [sales, setSales] = useState(20);
  const price = PRICES[at]! * 100;
  const one = feeBreakdown(price, fees.config, "creator", false, fees.processing);
  const share = (kobo: number) => `${(kobo / price) * 100}%`;

  return (
    <div>
      <div className="grid gap-9 rounded-3xl bg-white p-6 ring-1 ring-ice sm:p-10 lg:grid-cols-2 lg:gap-16">
        <div className="space-y-9 self-center">
          <Slider label="Your price" value={formatAmount(price)} min={0} max={PRICES.length - 1} at={at} onChange={setAt} />
          <Slider label="Sales in a month" value={String(sales)} min={1} max={200} at={sales} onChange={setSales} />
        </div>
        <div>
          <p className="text-slate-ink">You keep about</p>
          <p className="mt-3 font-headline text-6xl leading-none text-night sm:text-7xl" aria-live="polite">{formatAmount(one.creatorNet * sales)}</p>
          <p className="mt-2 text-slate-ink">from {formatAmount(price * sales)} in sales</p>
          <div aria-hidden="true" className="mt-6 flex h-4 gap-0.5 overflow-hidden rounded-full">
            <span className="bg-brand transition-[width] duration-300" style={{ width: share(one.creatorNet) }} />
            <span className="bg-brass transition-[width] duration-300" style={{ width: share(one.platformFee) }} />
            <span className="bg-steel transition-[width] duration-300" style={{ width: share(one.processingFee) }} />
          </div>
          <dl className="mt-5 space-y-2.5 text-[0.95rem]">
            <Row dot="bg-brand" label="You, per sale" value={formatAmount(one.creatorNet)} strong />
            <Row dot="bg-brass" label="Our platform fee" value={formatAmount(one.platformFee)} />
            <Row dot="bg-steel" label="Payment processing (Paystack), about" value={formatAmount(one.processingFee)} />
          </dl>
        </div>
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, at, onChange }: { label: string; value: string; min: number; max: number; at: number; onChange: (n: number) => void }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-4">
        <span className="font-medium text-slate-ink">{label}</span>
        <span className="tabular text-xl font-semibold text-night">{value}</span>
      </span>
      <input
        type="range" min={min} max={max} value={at} aria-valuetext={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-4 h-2 w-full cursor-pointer accent-brand"
      />
    </label>
  );
}

function Row({ dot, label, value, strong = false }: { dot: string; label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
      <dt className="flex-1 text-slate-ink">{label}</dt>
      <dd className={`tabular text-night ${strong ? "font-bold" : "font-medium"}`}>{value}</dd>
    </div>
  );
}
