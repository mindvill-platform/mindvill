"use client";

import { useState } from "react";
import { ChevronIcon } from "@/components/dashboard/icons";
import type { BuilderHome } from "@/lib/api";
import { longDate } from "@/lib/dates";

function Meter({ label, percent, note }: { label: string; percent: number; note: string }) {
  return (
    <div>
      <p className="flex justify-between gap-4 text-sm"><span className="font-medium">{label}</span><span className="tabular-nums text-dust">{percent}% used</span></p>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sand"><div className="h-full rounded-full bg-series" style={{ width: `${percent}%` }} /></div>
      <p className="mt-1.5 text-xs text-dust">{note}</p>
    </div>
  );
}

/** How much AI is left, in a word. Tap it for the rest. */
export function UsagePill({ home }: { home: Pick<BuilderHome, "today" | "usedPercent" | "resetsAt"> }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="relative"
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex h-9 items-center gap-1.5 rounded-full border border-sand bg-paper pl-4 pr-3 text-sm hover:border-ink/25">
        <span className="font-medium">Your AI</span>
        <span className="text-dust">{home.today ? `${home.today.usedPercent}% used today` : `${home.usedPercent}% used this month`}</span>
        <ChevronIcon width={15} height={15} className={`text-dust ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div tabIndex={-1} className="absolute left-1/2 top-11 w-[min(20rem,calc(100vw-2rem))] -translate-x-1/2 animate-[pop_.18s_ease-out] space-y-4 rounded-2xl border border-sand bg-paper p-4 text-left shadow-xl outline-none">
          {home.today && <Meter label="Today" percent={home.today.usedPercent} note="Starts again at midnight, Lagos time." />}
          <Meter label="This month" percent={home.usedPercent} note={`Starts again on ${longDate.format(new Date(home.resetsAt))}.`} />
          <p className="border-t border-sand pt-3 text-xs text-dust">The builder is for making products to sell. Longer products use more.</p>
        </div>
      )}
    </div>
  );
}
