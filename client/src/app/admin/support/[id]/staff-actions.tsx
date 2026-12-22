"use client";

import { useActionState, useState, useTransition } from "react";
import type { TicketStatus } from "@/lib/api";
import { STAFF_STATUS } from "@/lib/support";
import { supportReplyAction, ticketStatusAction, type SupportReplyState } from "../../actions";

export function StaffReplyForm({ ticketId, resolved }: { ticketId: string; resolved: boolean }) {
  const [state, action, pending] = useActionState<SupportReplyState, FormData>(supportReplyAction.bind(null, ticketId), {});
  return (
    <form key={state.sent ?? 0} action={action} className="space-y-3">
      <label htmlFor="reply" className="text-sm font-semibold">
        Reply to the creator
      </label>
      <textarea
        id="reply"
        name="body"
        rows={5}
        required
        maxLength={5000}
        placeholder="They get this by email and see it on their ticket."
        className="block w-full rounded-xl border border-sand bg-cream/40 px-3 py-2.5 text-sm outline-none focus:border-accent"
      />
      <div className="flex flex-wrap items-center gap-3">
        <select name="status" defaultValue={resolved ? "resolved" : "awaiting_creator"} className="h-10 rounded-full border border-sand bg-paper px-3 text-sm">
          <option value="awaiting_creator">Send, waiting on creator</option>
          <option value="in_progress">Send, we&apos;re working on it</option>
          <option value="resolved">Send and resolve</option>
        </select>
        <button type="submit" disabled={pending} className="inline-flex h-10 items-center rounded-full bg-forest px-5 text-sm font-semibold text-cream hover:bg-forest-soft disabled:opacity-50">
          {pending ? "Sending…" : "Send reply"}
        </button>
        {state.error && <p role="alert" className="text-sm text-clay">{state.error}</p>}
        {state.sent && !state.error && (
          <p role="status" className="text-sm text-forest">
            Sent{state.emailSent ? " and emailed" : ". Email isn't set up, so they'll see it on the ticket"}
          </p>
        )}
      </div>
    </form>
  );
}

const ORDER: TicketStatus[] = ["open", "in_progress", "awaiting_creator", "resolved"];

export function StatusButtons({ ticketId, status }: { ticketId: string; status: TicketStatus }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap gap-1.5">
      {ORDER.map((s) => (
        <button
          key={s}
          type="button"
          disabled={pending || s === status}
          aria-pressed={s === status}
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await ticketStatusAction(ticketId, s);
              if (!r.ok) setError(r.error);
            })
          }
          className={`inline-flex h-8 items-center rounded-full px-3 text-xs font-semibold transition-colors ${
            s === status ? "bg-forest text-cream" : "bg-sand/60 text-ink hover:bg-sand disabled:opacity-50"
          }`}
        >
          {STAFF_STATUS[s]}
        </button>
      ))}
      {error && <p role="alert" className="w-full text-sm text-clay">{error}</p>}
    </div>
  );
}
