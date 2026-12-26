"use client";

import { useEffect, useId, useState } from "react";
import { LogoMark } from "@/components/marketing/logo";

const WORDS = ["Mindvilling", "Stirring the pot", "Threading the beads", "Sharpening pencils", "Tying the gele", "Mindvilling some more", "Adding the pepper", "Counting the stitches", "Pressing the Ankara"];

/**
 * Something is happening: the logo draws itself beside a word that changes. Pass `label` when we know
 * exactly what's going on. Screen readers hear one steady phrase, `say`, instead of the changing words.
 */
export function Working({ label, say = "Working", large = false, className = "" }: { label?: string | null; say?: string; large?: boolean; className?: string }) {
  const id = useId();
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (label || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setAt((n) => (n + 1) % WORDS.length), 2600);
    return () => clearInterval(timer);
  }, [label]);
  return (
    <span role="status" className={`inline-flex items-center ${large ? "flex-col gap-4 text-lg" : "gap-2.5 text-sm"} font-medium ${className}`}>
      <LogoMark id={`mark${id}`} className={`drawing shrink-0 ${large ? "h-12" : "h-4.5"} w-auto`} />
      {label ? <span className="shimmer min-w-0 break-words">{label}…</span> : (
        <>
          <span className="sr-only">{say}…</span>
          <span aria-hidden="true" key={at} className="animate-[word-in_.35s_ease-out]"><span className="shimmer">{WORDS[at]}…</span></span>
        </>
      )}
    </span>
  );
}

/** Stands in for a page or a panel while it loads. It waits a moment, so quick loads don't flash it. */
export function PageWorking({ className = "h-96" }: { className?: string }) {
  return (
    <div className={`grid place-items-center ${className}`}>
      <Working large say="Loading" className="animate-[pop_.4s_.3s_ease-out_both]" />
    </div>
  );
}
