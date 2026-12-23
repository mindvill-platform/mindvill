"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

/** Asks again every 6 seconds for 5 minutes, then leaves it to the button. */
export function Recheck({ className = "bg-navy text-frost hover:bg-harbour" }: { className?: string }) {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  const [pending, start] = useTransition();
  useEffect(() => {
    if (tries >= 50) return;
    const timer = setTimeout(() => {
      setTries((n) => n + 1);
      start(() => router.refresh());
    }, 6000);
    return () => clearTimeout(timer);
  }, [tries, router]);
  return (
    <button type="button" disabled={pending} onClick={() => start(() => router.refresh())}
      className={`mt-6 inline-flex h-12 items-center rounded-full px-6 font-semibold disabled:opacity-60 ${className}`}>
      {pending ? "Checking…" : "Check again"}
    </button>
  );
}
