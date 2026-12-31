"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";

/** On a phone there's room for one thing: the outline sits above the settings, and steps aside while a page is open. */
export function StudioFrame({ outline, children }: { outline: ReactNode; children: ReactNode }) {
  const writing = useSelectedLayoutSegment() === "pages";
  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
      <aside className={`${writing ? "hidden lg:block" : ""} lg:sticky lg:top-6`}>{outline}</aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
