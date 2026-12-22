"use client";

import { useState, useTransition } from "react";
import { runAdminAction, type AdminAction } from "./actions";

const tones = {
  danger: "bg-clay/10 text-clay hover:bg-clay/20",
  neutral: "bg-sand/60 text-ink hover:bg-sand",
};

/**
 * A button that asks for a reason before it runs. The reason goes into the audit log and,
 * for holds and takedowns, is shown to the seller.
 */
export function ReasonAction({
  action,
  id,
  label,
  prompt,
  tone = "neutral",
}: {
  action: AdminAction;
  id: string;
  label: string;
  /** What the admin is asked, e.g. "Why put this store on hold? The seller will see this." */
  prompt: string;
  tone?: keyof typeof tones;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const button = `inline-flex h-9 items-center rounded-full px-3.5 text-[0.8rem] font-semibold transition-colors disabled:opacity-50`;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${button} ${tones[tone]}`}>
        {label}
      </button>
    );
  }

  return (
    <form
      className="w-full max-w-md space-y-2 rounded-2xl border border-sand bg-cream/70 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const result = await runAdminAction(action, id, reason);
          if (result.ok) {
            setOpen(false);
            setReason("");
          } else setError(result.error);
        });
      }}
    >
      <label className="block text-sm font-medium">
        {prompt}
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
          minLength={5}
          maxLength={500}
          rows={2}
          autoFocus
          className="mt-1.5 block w-full rounded-xl border border-sand bg-paper px-3 py-2 text-sm font-normal outline-none focus:border-accent"
        />
      </label>
      {error && <p role="alert" className="text-sm text-clay">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={`${button} ${tones[tone]}`}>
          {pending ? "Saving…" : label}
        </button>
        <button type="button" disabled={pending} onClick={() => setOpen(false)} className={`${button} text-dust hover:bg-sand/60`}>
          Cancel
        </button>
      </div>
    </form>
  );
}
