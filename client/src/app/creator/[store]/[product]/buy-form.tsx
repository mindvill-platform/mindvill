"use client";

import { useActionState } from "react";
import Link from "next/link";
import type { ProductKind } from "@/lib/api";
import { formatAmount, formatNaira } from "@/lib/money";
import { buyAction, type BuyState } from "./actions";

const input = "h-12 w-full rounded-2xl border border-ice bg-white px-4 text-base text-navy placeholder:text-slate-ink/60 focus:outline-2 focus:outline-brand";
const policy = "font-semibold text-harbour underline-offset-2 hover:underline";

const NOTE: Record<ProductKind, string> = {
  digital: "Check it's right: your files are sent here.",
  service: "Check it's right: your receipt and the next steps go here.",
  course: "Check it's right: the link to your course is sent here.",
};
const FREE: Record<ProductKind, string> = { digital: "Get it free", service: "Book it free", course: "Join free" };

export function BuyForm({ kind, productId, price, total, fee, email }: { kind: ProductKind; productId: string; price: number; total: number; fee: number; email: string }) {
  const [state, action, pending] = useActionState<BuyState, FormData>(buyAction.bind(null, productId, total), {});
  const free = total === 0;
  const errors = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3">
      {state.error && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      <div className="space-y-1.5">
        <label htmlFor="buy-email" className="block text-sm font-semibold">Your email</label>
        <input id="buy-email" name="email" type="email" inputMode="email" autoComplete="email" required placeholder="you@example.com"
          defaultValue={state.values?.email ?? email} aria-invalid={errors.email ? true : undefined} aria-describedby="buy-email-note" className={input} />
        <p id="buy-email-note" className={`text-xs ${errors.email ? "text-red-600" : "text-slate-ink"}`}>
          {errors.email ?? NOTE[kind]}
        </p>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="buy-name" className="block text-sm font-semibold">Your name <span className="font-normal text-slate-ink">(optional)</span></label>
        <input id="buy-name" name="name" autoComplete="name" maxLength={100} defaultValue={state.values?.name} className={input} />
        {errors.name && <p className="text-xs text-red-600">{errors.name}</p>}
      </div>
      {fee > 0 && (
        <dl className="space-y-1 rounded-2xl bg-mist/60 p-3 text-sm">
          <div className="flex justify-between"><dt className="text-slate-ink">Price</dt><dd>{formatAmount(price)}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-ink">Service fee</dt><dd>{formatAmount(fee)}</dd></div>
          <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{formatAmount(total)}</dd></div>
        </dl>
      )}
      <button type="submit" disabled={pending}
        className="flex h-14 w-full items-center justify-center rounded-full bg-navy text-base font-semibold text-frost transition-colors hover:bg-harbour disabled:opacity-60">
        {pending ? "One moment…" : free ? FREE[kind] : `Pay ${fee > 0 ? formatAmount(total) : formatNaira(total)}`}
      </button>
      <p className="text-center text-xs leading-relaxed text-slate-ink">
        {free ? "By continuing" : "Secure payment by Paystack. By paying"} you agree to the{" "}
        <Link href="/legal/terms" target="_blank" className={policy}>terms</Link>,{" "}
        <Link href="/legal/privacy" target="_blank" className={policy}>privacy policy</Link> and{" "}
        <Link href="/legal/refunds" target="_blank" className={policy}>refund policy</Link>.
      </p>
    </form>
  );
}
