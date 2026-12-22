"use client";

import { useActionState, useState, useTransition } from "react";
import { rateAction, replyAction, resolveAction, type ReplyState } from "../actions";

export function ReplyForm({ ticketId }: { ticketId: string }) {
  const [state, action, pending] = useActionState<ReplyState, FormData>(replyAction.bind(null, ticketId), {});
  return (
    // A new key after each send clears the box
    <form key={state.sent ?? 0} action={action} className="space-y-2">
      <label htmlFor="reply" className="sr-only">
        Your reply
      </label>
      <textarea
        id="reply"
        name="body"
        rows={4}
        required
        maxLength={5000}
        placeholder="Write a reply…"
        className="block w-full rounded-2xl border border-sand bg-cream/40 px-4 py-3 text-base outline-none focus:border-accent sm:text-sm"
      />
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="inline-flex h-10 items-center rounded-full bg-forest px-5 text-sm font-semibold text-cream hover:bg-forest-soft disabled:opacity-50">
          {pending ? "Sending…" : "Send reply"}
        </button>
        {state.error && <p role="alert" className="text-sm text-clay">{state.error}</p>}
      </div>
    </form>
  );
}

export function ResolveButton({ ticketId }: { ticketId: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => resolveAction(ticketId))}
      className="text-sm font-semibold text-dust hover:text-ink disabled:opacity-50"
    >
      {pending ? "Closing…" : "This is sorted, close the ticket"}
    </button>
  );
}

const LABELS = ["Very poor", "Poor", "Okay", "Good", "Excellent"];

export function Rating({ ticketId, rating }: { ticketId: string; rating: number | null }) {
  const [pending, start] = useTransition();
  const [hover, setHover] = useState(0);
  if (rating) {
    return (
      <p className="text-sm">
        You rated this <span className="font-semibold">{rating} out of 5</span> ({LABELS[rating - 1]}). Thank you.
      </p>
    );
  }
  const shown = hover || 0;
  return (
    <div>
      <p className="font-semibold">How did we do?</p>
      <div className="mt-2 flex items-center gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            disabled={pending}
            aria-label={`${n} out of 5: ${LABELS[n - 1]}`}
            onMouseEnter={() => setHover(n)}
            onFocus={() => setHover(n)}
            onClick={() => start(() => rateAction(ticketId, n))}
            className={`flex h-11 w-11 items-center justify-center rounded-full text-2xl transition-colors disabled:opacity-50 ${
              n <= shown ? "text-accent" : "text-sand hover:text-accent/60"
            }`}
          >
            ★
          </button>
        ))}
        {shown > 0 && <span className="ml-2 text-sm text-dust">{LABELS[shown - 1]}</span>}
      </div>
    </div>
  );
}
