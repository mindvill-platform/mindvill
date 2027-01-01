"use client";

import type { ReactNode } from "react";
import { ImageIcon } from "@/components/dashboard/icons";

export const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const coverProblem = (file: File) => (!COVER_TYPES.includes(file.type) ? "Use a JPG, PNG or WebP image." : file.size > 5 * 1024 * 1024 ? "Cover images can be up to 5 MB." : null);

/** The course's cover, as wide as it shows on cards. Press it, or drop a picture on it, to choose one. */
export function CoverField({ url, onPick, busy = null, disabled = false, what = "course", children }: { what?: string; url: string | null; onPick: (file: File) => void; busy?: string | null; disabled?: boolean; children?: ReactNode }) {
  return (
    <div>
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); const file = e.dataTransfer.files[0]; if (file && !disabled) onPick(file); }}
        className={`group relative grid aspect-[16/9] place-items-center overflow-hidden rounded-2xl border has-focus-visible:outline-2 has-focus-visible:outline-accent ${disabled ? "" : "cursor-pointer hover:border-accent"} ${url ? "border-sand" : "border-dashed border-dust/50 bg-sand/25"}`}
      >
        {url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={`The ${what} cover`} className="absolute inset-0 h-full w-full object-cover" />
        )}
        {!disabled && (
          <span className={`relative flex flex-col items-center gap-1.5 text-center text-sm ${url ? "rounded-full bg-black/65 px-4 py-2 font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-has-focus-visible:opacity-100" : "px-4 text-dust"}`}>
            {url ? "Change the cover" : (<><ImageIcon width={26} height={26} className="text-accent" /><span className="font-semibold text-ink">Add a cover image</span><span>JPG, PNG or WebP, up to 5 MB. Wide pictures work best.</span></>)}
          </span>
        )}
        {busy && <span className="absolute inset-0 grid place-items-center bg-paper/85 font-semibold text-accent" role="status">{busy}</span>}
        <input type="file" accept={COVER_TYPES.join(",")} disabled={disabled || Boolean(busy)} aria-label={url ? "Change the cover image" : "Add a cover image"} className="sr-only"
          onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) onPick(file); }} />
      </label>
      {children}
    </div>
  );
}
