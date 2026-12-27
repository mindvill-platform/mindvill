"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { ChevronIcon } from "./icons";

/** The box at the top of the sidebar: whose store this is, and everything about the account behind it */
export function StoreMenu({ label, children }: { label: ReactNode; children: ReactNode }) {
  const box = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  const last = useRef(path);
  useEffect(() => {
    if (last.current === path) return; // leave it alone if they opened it while the page was still loading
    last.current = path;
    if (box.current) box.current.open = false;
  }, [path]);
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) box.current.open = false;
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
    <details ref={box} className="group relative">
      <summary aria-label="Store and account" className="flex cursor-pointer list-none items-center gap-3 rounded-xl border border-sand bg-paper p-2 pr-3 hover:border-ink/25 [&::-webkit-details-marker]:hidden">
        {label}
        <ChevronIcon width={17} height={17} className="ml-auto shrink-0 text-dust transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="absolute inset-x-0 top-full z-30 mt-2 origin-top animate-[pop_.18s_ease-out] rounded-xl border border-sand bg-paper p-1.5 shadow-xl">{children}</div>
    </details>
  );
}
