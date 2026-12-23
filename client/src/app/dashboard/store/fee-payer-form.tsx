"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/ui/button";
import { feeBreakdown, type FeePayer } from "@/lib/fees";
import { brand } from "@/lib/brand";
import { formatAmount } from "@/lib/money";
import type { FeeTerms } from "@/lib/api";
import { describeFee } from "@/lib/fee-text";
import { setFeePayerAction, type FeePayerState } from "./actions";

const EXAMPLE = 500_000; // ₦5,000

export function FeePayerForm({ terms }: { terms: FeeTerms }) {
  const [state, action] = useActionState<FeePayerState, FormData>(setFeePayerAction, {});
  const options: { value: FeePayer; title: string }[] = [
    { value: "creator", title: "I pay it, from the price" },
    { value: "customer", title: "My customer pays it, on top of the price" },
  ];
  return (
    <form action={action} className="space-y-4">
      {state.error && <Alert>{state.error}</Alert>}
      {state.saved && <Alert tone="success">Saved. It applies to new sales.</Alert>}
      <p className="text-sm text-neutral-600">
        Mindvill&apos;s fee is {describeFee(terms)}.{!terms.waiver?.active && " The payment provider's processing fee comes from your share either way."}
        {terms.waiver?.active && (
          <strong className="font-semibold text-forest">
            {" "}You&apos;re on a launch promotion: {brand.name} covers the platform fee and payment processing
            {terms.waiver.until ? ` until ${new Date(terms.waiver.until).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Africa/Lagos" })}` : ""}
            {terms.waiver.limit !== null ? ` on your first ${formatAmount(terms.waiver.limit)} of sales` : ""}.
          </strong>
        )}
      </p>
      <fieldset className="space-y-2">
        <legend className="sr-only">Who pays the platform fee</legend>
        {options.map((o) => {
          const b = feeBreakdown(EXAMPLE, terms.config, o.value, false, terms.processing);
          return (
            <label key={o.value} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-sand bg-white p-4 has-[:checked]:border-forest has-[:checked]:bg-forest/5">
              <input type="radio" name="feePayer" value={o.value} defaultChecked={terms.feePayer === o.value} className="mt-1 h-4 w-4 accent-forest" />
              <span className="text-sm">
                <span className="block font-semibold">{o.title}</span>
                <span className="text-neutral-500">
                  On a {formatAmount(EXAMPLE)} product the customer pays {formatAmount(b.gross)} and you get {b.processingFee > 0 && "about "}{formatAmount(b.creatorNet)}.
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>
      {terms.feePayerIsDefault && <p className="text-xs text-neutral-500">You haven&apos;t chosen yet, so the Mindvill default applies.</p>}
      <SubmitButton pendingText="Saving…" className="sm:w-auto sm:px-6">Save</SubmitButton>
    </form>
  );
}
