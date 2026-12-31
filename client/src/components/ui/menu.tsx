"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { DotsIcon } from "@/components/dashboard/icons";

export const menuItem = "flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium text-ink/85 hover:bg-sand/60 hover:text-ink disabled:opacity-40";

/** Three dots that open a short list of buttons. Choosing one closes it. */
export function Menu({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (box.current?.open && !box.current.contains(e.target as Node)) box.current.open = false;
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !box.current?.open) return;
      box.current.open = false;
      box.current.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, []);
  return (
    <details ref={box} className={`relative shrink-0 ${className}`}>
      <summary aria-label={label} className="grid h-9 w-9 cursor-pointer list-none place-items-center rounded-full text-dust hover:bg-sand/60 hover:text-ink [&::-webkit-details-marker]:hidden">
        <DotsIcon width={18} height={18} />
      </summary>
      <div
        onClick={(e) => { if ((e.target as HTMLElement).closest("button, a") && box.current) box.current.open = false; }}
        className="absolute right-0 top-full z-30 mt-1 w-56 origin-top-right animate-[pop_.16s_ease-out] rounded-xl border border-sand bg-paper p-1.5 shadow-xl"
      >
        {children}
      </div>
    </details>
  );
}
