"use client";

import { useActionState } from "react";
import { giveProAction, type GiveProState } from "../../actions";

const input = "h-10 w-full rounded-xl border border-sand bg-white px-3 text-sm focus:outline-2 focus:outline-accent";

export function GiveProForm({ storeId }: { storeId: string }) {
  const [state, action, pending] = useActionState<GiveProState, FormData>(giveProAction.bind(null, storeId), {});
  return (
    <form action={action} className="mt-4 space-y-3">
      {state.error && <p role="alert" className="rounded-xl bg-clay/10 p-3 text-sm text-clay">{state.error}</p>}
      {state.ok && <p role="status" className="rounded-xl bg-forest/10 p-3 text-sm text-forest">Done. The days were added.</p>}
      <div className="grid gap-3 sm:grid-cols-[9rem_1fr]">
        <label className="space-y-1 text-sm">
          <span className="font-medium">Free Pro days</span>
          <input name="days" inputMode="numeric" required maxLength={3} defaultValue={state.values?.days ?? "30"} className={input} />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Reason (recorded in the audit log)</span>
          <input name="reason" required minLength={5} maxLength={500} placeholder="e.g. Launch partner" defaultValue={state.values?.reason} className={input} />
        </label>
      </div>
      <button type="submit" disabled={pending} className="inline-flex h-10 items-center rounded-full bg-forest px-4 text-sm font-semibold text-cream hover:bg-forest-soft disabled:opacity-50">
        {pending ? "Adding…" : "Give free Pro"}
      </button>
    </form>
  );
}
