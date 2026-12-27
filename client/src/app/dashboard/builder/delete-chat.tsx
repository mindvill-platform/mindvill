"use client";

import { useState, useTransition } from "react";
import { deleteChatAction } from "./actions";

export function DeleteChat({ id, title }: { id: string; title: string }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const remove = () =>
    start(async () => {
      const result = await deleteChatAction(id);
      if (!result.ok) setError(result.error);
    });
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} aria-label={`Delete “${title}”`} className="shrink-0 px-5 py-4 text-sm font-medium text-dust hover:text-clay">
        Delete
      </button>
    );
  }
  return (
    <span className="flex shrink-0 flex-col items-end gap-1 px-5 py-3 text-sm">
      <span className="flex gap-3">
        <button type="button" onClick={remove} disabled={pending} className="font-semibold text-clay disabled:opacity-60">{pending ? "Deleting…" : "Yes, delete"}</button>
        <button type="button" onClick={() => setAsking(false)} className="text-dust hover:text-ink">Keep</button>
      </span>
      {error && <span role="alert" className="text-xs text-clay">{error}</span>}
    </span>
  );
}
