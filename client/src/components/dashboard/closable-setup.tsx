"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { SETUP_CLOSED_COOKIE } from "@/lib/setup-closed";
import { CloseIcon } from "./icons";

// A cookie, not localStorage, so the server leaves the panel out and it never flashes up
function remember(storeId: string) {
  document.cookie = `${SETUP_CLOSED_COOKIE}=${storeId}; path=/; max-age=31536000; samesite=lax`;
}

/** Puts a close button on "Getting started". There's none before the store exists: the panel is the way to create it. */
export function ClosableSetup({ storeId, className, style, children }: { storeId: string | null; className: string; style: CSSProperties; children: ReactNode }) {
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  return (
    <div className={`relative ${className}`} style={style}>
      {children}
      {storeId && (
        <button
          type="button"
          aria-label="Close getting started"
          onClick={() => {
            remember(storeId);
            setClosed(true);
          }}
          className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full text-cream/70 hover:bg-cream/10 hover:text-cream focus-visible:outline-2 focus-visible:outline-accent-light sm:right-5 sm:top-5"
        >
          <CloseIcon width={20} height={20} />
        </button>
      )}
    </div>
  );
}
