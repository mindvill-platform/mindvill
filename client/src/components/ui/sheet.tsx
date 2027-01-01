"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "@/components/dashboard/icons";

/** A box over the page: from the bottom on a phone, in the middle on a laptop. The browser keeps the keyboard inside it. */
export function Sheet({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = box.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={box}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      className={`m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl border border-sand bg-paper p-5 text-ink shadow-2xl backdrop:bg-black/45 open:animate-[pop_.22s_ease-out] sm:m-auto sm:rounded-3xl sm:p-7 ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"}`}
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <h2 className="text-xl font-semibold leading-tight">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-1.5 -mt-1.5 grid h-10 w-10 shrink-0 place-items-center rounded-full text-dust hover:bg-sand/60"><CloseIcon /></button>
      </div>
      {children}
    </dialog>
  );
}

/** "Are you sure?" with what will happen, before something that can't be undone */
export function Confirm({ title, text, action, onYes, onClose, pending, error }: { title: string; text: string; action: string; onYes: () => void; onClose: () => void; pending: boolean; error: string | null }) {
  const button = "inline-flex h-11 items-center rounded-full px-5 text-sm font-semibold disabled:opacity-50";
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="leading-relaxed text-dust">{text}</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-clay/10 p-3 text-sm text-clay">{error}</p>}
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={onYes} className={`${button} bg-[#b4402a] text-white hover:bg-[#98341f]`}>{pending ? "One moment…" : action}</button>
        <button type="button" disabled={pending} onClick={onClose} className={`${button} border border-sand hover:bg-sand/50`}>Cancel</button>
      </div>
    </Sheet>
  );
}
