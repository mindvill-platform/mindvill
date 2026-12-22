"use client";

import { useActionState } from "react";
import { acceptTermsAction, type AcceptState } from "@/app/dashboard/legal/actions";

export function TermsGateForm() {
  const [state, action, pending] = useActionState<AcceptState, FormData>(acceptTermsAction, {});
  return (
    <form action={action} className="mt-5 space-y-4">
      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" name="accept" required className="mt-0.5 h-4 w-4 shrink-0 accent-forest" />
        <span>I have read and agree to these, including the refund and prohibited products policies they include.</span>
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-clay">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="flex h-12 w-full items-center justify-center rounded-full bg-forest text-sm font-semibold text-cream hover:bg-forest-soft disabled:opacity-60"
      >
        {pending ? "Saving…" : "Accept and continue"}
      </button>
    </form>
  );
}
