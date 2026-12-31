"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { brand } from "@/lib/brand";
import { CloseIcon, SparkIcon } from "./icons";

const KEY = "mv:pro-card";
const EVENT = "mv:pro-card-change";
function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}

/** At the foot of the sidebar until they close it. Closing it before Pro is on sale doesn't hide the one that says it is. */
export function ProCard({ open }: { open: boolean }) {
  const now = open ? "open" : "soon";
  const closed = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY) === now, () => true);
  if (closed) return null;
  return (
    <section aria-label={`${brand.name} Pro`} className="relative animate-[pop_.35s_ease-out] overflow-hidden rounded-xl border border-sand bg-paper p-4">
      <span aria-hidden="true" className="hatch absolute inset-x-0 top-0 h-16 text-accent/15 [mask-image:linear-gradient(#000,transparent)]" />
      <button
        type="button"
        aria-label="Close this card"
        onClick={() => {
          localStorage.setItem(KEY, now);
          window.dispatchEvent(new Event(EVENT));
        }}
        className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-lg text-dust hover:bg-sand/60 hover:text-ink"
      >
        <CloseIcon width={16} height={16} />
      </button>
      <span className="relative grid h-10 w-10 place-items-center rounded-lg border border-sand bg-paper text-accent"><SparkIcon /></span>
      <p className="relative mt-3 font-semibold">{brand.name} Pro{open ? "" : " is coming"}</p>
      <p className="relative mt-1 text-sm leading-snug text-dust">Sell online courses, draft products with {brand.ai}, and learn in the Academy.</p>
      <Link href="/dashboard/pro" className="relative mt-3 flex h-9 items-center justify-center rounded-lg border border-sand bg-sand/40 text-sm font-semibold hover:bg-sand/80">{open ? "See Pro" : "See what’s in it"}</Link>
    </section>
  );
}
