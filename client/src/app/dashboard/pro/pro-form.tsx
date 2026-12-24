"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { formatAmount } from "@/lib/money";
import { goProAction, type GoProState } from "./actions";

/** Pick a month or a year, then pay. Shows only the periods on sale. */
export function ProForm({ prices, active }: { prices: { month: number | null; year: number | null }; active: boolean }) {
  const [state, action, pending] = useActionState<GoProState, FormData>(goProAction.bind(null, prices), {});
  const options = (["year", "month"] as const).flatMap((p) => (prices[p] ? [{ period: p, price: prices[p] }] : []));
  const [picked, setPicked] = useState(options[0]?.period ?? "month");
  const price = options.find((o) => o.period === picked)?.price ?? 0;
  const saving = prices.month && prices.year ? prices.month * 12 - prices.year : 0;

  return (
    <form action={action} className="space-y-4">
      {state.error && <p role="alert" className="rounded-xl bg-clay/10 p-3 text-sm text-clay">{state.error}</p>}
      <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">How long</legend>
        {options.map((o) => (
          <label
            key={o.period}
            className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 has-focus-visible:outline-2 has-focus-visible:outline-accent ${picked === o.period ? "border-accent bg-accent/5" : "border-sand bg-white"}`}
          >
            <input type="radio" name="period" value={o.period} checked={picked === o.period} onChange={() => setPicked(o.period)} className="mt-1 h-4 w-4 accent-accent" />
            <span>
              <span className="block text-sm text-dust">One {o.period}</span>
              <span className="font-display block text-2xl font-medium">{formatAmount(o.price)}</span>
              {o.period === "year" && saving > 0 && <span className="block text-sm font-semibold text-forest">{formatAmount(saving)} less than 12 months</span>}
            </span>
          </label>
        ))}
      </fieldset>
      <button type="submit" disabled={pending} className="inline-flex h-12 w-full items-center justify-center rounded-full bg-accent px-6 font-semibold text-white hover:bg-accent-dark disabled:opacity-60 sm:w-auto">
        {pending ? "One moment…" : `Pay ${formatAmount(price)}`}
      </button>
      <p className="text-sm text-dust">
        Card, bank transfer or USSD, through Paystack. You pay once and it doesn&apos;t renew by itself.
        {active && " The new time is added after what you have left."}{" "}
        Pro payments aren&apos;t refundable (<Link href="/legal/refunds#pro" target="_blank" className="font-semibold text-accent hover:text-accent-dark">refund policy</Link>).
      </p>
    </form>
  );
}
