"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { REPORT_REASONS } from "@/lib/reports";
import { reportProductAction, type ReportState } from "./actions";

const control = "block w-full rounded-xl border border-ice bg-white px-3 text-base text-navy focus:outline-2 focus:outline-harbour sm:text-sm";

export function ReportForm({ productId, signedInEmail, backHref }: { productId: string; signedInEmail: string | null; backHref: string }) {
  const [state, action, pending] = useActionState<ReportState, FormData>(reportProductAction.bind(null, productId), {});
  const [reason, setReason] = useState(state.values?.reason ?? "");
  const err = (k: string) => state.fieldErrors?.[k]?.[0];

  if (state.sent) {
    return (
      <div role="status" className="space-y-3">
        <p className="font-display text-2xl font-medium">Thank you. We&apos;ve got it.</p>
        <p className="text-slate-ink">
          {state.sent.duplicate
            ? "You've already reported this product, and the team is looking at it."
            : "We've emailed you a confirmation. If the product breaks our rules, we take it down."}
        </p>
        <Link href={backHref} className="inline-block font-semibold text-harbour hover:text-navy">
          Back to the product
        </Link>
      </div>
    );
  }

  const hint = REPORT_REASONS.find((r) => r.value === reason)?.hint;
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">What&apos;s the problem?</legend>
        {REPORT_REASONS.map((r) => (
          <label
            key={r.value}
            className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm ${
              reason === r.value ? "border-navy bg-white font-semibold" : "border-ice bg-white/60 hover:bg-white"
            }`}
          >
            <input type="radio" name="reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="mt-0.5 accent-navy" />
            {r.label}
          </label>
        ))}
        {hint && <p className="text-xs text-slate-ink">{hint}</p>}
        {err("reason") && <p className="text-xs text-red-600">{err("reason")}</p>}
      </fieldset>

      <div className="space-y-1.5">
        <label htmlFor="details" className="block text-sm font-semibold">
          Details
        </label>
        <textarea id="details" name="details" rows={5} maxLength={2000} required defaultValue={state.values?.details}
          placeholder="What did you see? Links to the original work help us act faster."
          className={`${control} py-2.5 ${err("details") ? "border-red-500" : ""}`} />
        {err("details") && <p className="text-xs text-red-600">{err("details")}</p>}
      </div>

      {signedInEmail ? (
        <p className="text-sm text-slate-ink">We&apos;ll follow up at {signedInEmail}.</p>
      ) : (
        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-sm font-semibold">
            Your email
          </label>
          <input id="email" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={state.values?.email}
            className={`${control} h-11 ${err("email") ? "border-red-500" : ""}`} />
          <p className="text-xs text-slate-ink">So we can follow up. Never shown to the seller.</p>
          {err("email") && <p className="text-xs text-red-600">{err("email")}</p>}
        </div>
      )}

      <button type="submit" disabled={pending} className="flex h-12 w-full items-center justify-center rounded-full bg-navy text-sm font-semibold text-frost hover:bg-harbour disabled:opacity-60">
        {pending ? "Sending…" : "Send report"}
      </button>
    </form>
  );
}
