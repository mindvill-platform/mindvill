"use client";

import { useActionState, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/button";
import { TOPICS } from "@/lib/support";
import { createTicketAction, type NewTicketState } from "../actions";

export type SaleOption = { id: string; label: string };

const control =
  "block w-full rounded-lg border border-neutral-300 bg-white px-3 text-base text-neutral-900 focus:outline-2 focus:outline-brand sm:text-sm";

export function NewTicketForm({ sales, initialOrderId }: { sales: SaleOption[]; initialOrderId: string }) {
  const [state, action] = useActionState<NewTicketState, FormData>(createTicketAction, {});
  const v = state.values;
  const [topic, setTopic] = useState(v?.topic ?? (initialOrderId ? "sale" : ""));
  const hint = TOPICS.find((t) => t.value === topic)?.hint;
  const err = (k: string) => state.fieldErrors?.[k]?.[0];

  return (
    <form action={action} className="space-y-5" noValidate>
      {state.error && <Alert>{state.error}</Alert>}

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-neutral-800">What is it about?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {TOPICS.map((t) => (
            <label
              key={t.value}
              className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                topic === t.value ? "border-forest bg-forest/5 font-semibold" : "border-sand bg-paper hover:bg-cream"
              }`}
            >
              <input type="radio" name="topic" value={t.value} checked={topic === t.value} onChange={() => setTopic(t.value)} className="accent-forest" />
              {t.label}
            </label>
          ))}
        </div>
        {hint && <p className="text-xs text-dust">{hint}</p>}
        {err("topic") && <p className="text-xs text-red-600">{err("topic")}</p>}
      </fieldset>

      {(topic === "sale" || topic === "payout") && sales.length > 0 && (
        <div className="space-y-1.5">
          <label htmlFor="orderId" className="block text-sm font-medium text-neutral-800">
            Which sale? <span className="font-normal text-neutral-400">(optional)</span>
          </label>
          <select id="orderId" name="orderId" defaultValue={v?.orderId ?? initialOrderId} className={`${control} h-11`}>
            <option value="">Not about one sale</option>
            {sales.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <p className="text-xs text-dust">We&apos;ll see the sale on your ticket, so you don&apos;t have to type the details.</p>
        </div>
      )}

      <Field label="Subject" name="subject" maxLength={120} required placeholder="e.g. Buyer says the download link isn't working"
        defaultValue={v?.subject} errors={state.fieldErrors?.subject} />

      <div className="space-y-1.5">
        <label htmlFor="body" className="block text-sm font-medium text-neutral-800">
          Tell us what happened
        </label>
        <textarea id="body" name="body" rows={6} maxLength={5000} required defaultValue={v?.body}
          placeholder="What you expected, what happened instead, and anything you've already tried."
          className={`${control} py-2.5 ${err("body") ? "border-red-500" : ""}`} />
        {err("body") && <p className="text-xs text-red-600">{err("body")}</p>}
      </div>

      <SubmitButton pendingText="Sending…" className="sm:w-auto sm:px-6">
        Send to support
      </SubmitButton>
    </form>
  );
}
