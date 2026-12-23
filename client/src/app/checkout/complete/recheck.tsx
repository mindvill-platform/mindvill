"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

/** Asks again every 6 seconds for 5 minutes, then leaves it to the button. */
export function Recheck() {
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
      className="mt-6 inline-flex h-12 items-center rounded-full bg-navy px-6 font-semibold text-frost hover:bg-harbour disabled:opacity-60">
      {pending ? "Checking…" : "Check again"}
    </button>
  );
}
