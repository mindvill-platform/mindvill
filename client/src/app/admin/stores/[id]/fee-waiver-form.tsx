"use client";

import { useActionState } from "react";
import { setFeeWaiverAction, type FeeWaiverState } from "../../actions";

const input = "h-10 w-full rounded-xl border border-sand bg-white px-3 text-sm focus:outline-2 focus:outline-accent";

export function FeeWaiverForm({ storeId, active }: { storeId: string; active: boolean }) {
  const [state, action, pending] = useActionState<FeeWaiverState, FormData>(setFeeWaiverAction, {});
  return (
    <form action={action} className="mt-3 space-y-3">
      <input type="hidden" name="storeId" value={storeId} />
      {state.error && <p role="alert" className="rounded-xl bg-clay/10 p-3 text-sm text-clay">{state.error}</p>}
      {state.ok && <p role="status" className="rounded-xl bg-forest/10 p-3 text-sm text-forest">Saved. It applies to the store&apos;s next sales.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="font-medium">No fee until (last day)</span>
          <input type="date" name="until" className={input} />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Or until sales reach (₦)</span>
          <input name="limit" inputMode="decimal" placeholder="e.g. 100,000" className={input} />
        </label>
      </div>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Reason (recorded in the audit log)</span>
        <input name="reason" required minLength={5} maxLength={500} placeholder="e.g. Launch promotion for early creators" className={input} />
      </label>
      <p className="text-xs text-dust">Set both and the waiver ends at whichever comes first. Payment-provider fees still apply and are recorded as a platform cost.</p>
      <div className="flex flex-wrap gap-2">
        <button type="submit" name="intent" value="set" disabled={pending} className="inline-flex h-10 items-center rounded-full bg-forest px-4 text-sm font-semibold text-cream hover:bg-forest-soft disabled:opacity-50">
          {active ? "Replace waiver" : "Start waiver"}
        </button>
        {active && (
          <button type="submit" name="intent" value="end" disabled={pending} formNoValidate className="inline-flex h-10 items-center rounded-full bg-sand/70 px-4 text-sm font-semibold hover:bg-sand disabled:opacity-50">
            End waiver now
          </button>
        )}
      </div>
    </form>
  );
}
