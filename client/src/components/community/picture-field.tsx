"use client";

import { useEffect, useMemo } from "react";
import { imageTicketAction } from "@/app/community/actions";
import { CloseIcon, ImageIcon } from "@/components/dashboard/icons";
import { lightPicture } from "@/lib/square-picture";
import { uploadToSignedUrl } from "@/lib/upload";

/** A picture chosen for a post, shown before it's sent. `kept`: the one the post already has. */
export function PictureField({ file, kept, onChange, onRemoveKept, disabled }: { file: File | null; kept?: string | null; onChange: (file: File | null) => void; onRemoveKept?: () => void; disabled: boolean }) {
  const shown = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (shown) URL.revokeObjectURL(shown); }, [shown]);
  const url = shown ?? kept;
  return url ? (
    <div className="relative w-fit">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="The picture on this post" className="max-h-64 rounded-xl border border-sand object-contain" />
      <button type="button" disabled={disabled} onClick={() => (file ? onChange(null) : onRemoveKept?.())} aria-label="Remove the picture" className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-black/70 text-white"><CloseIcon width={17} height={17} /></button>
    </div>
  ) : (
    <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-3 text-sm font-semibold text-dust hover:bg-sand/50 hover:text-ink has-focus-visible:outline-2 has-focus-visible:outline-accent">
      <ImageIcon width={19} height={19} /> Add a picture
      <input type="file" accept="image/*" disabled={disabled} className="sr-only" onChange={(e) => { onChange(e.target.files?.[0] ?? null); e.target.value = ""; }} />
    </label>
  );
}

/** Shrinks the picture on the phone, then sends it straight to storage. Throws with words to show. */
export async function sendPicture(slug: string, file: File) {
  const light = await lightPicture(file);
  const ticket = await imageTicketAction(slug, { fileName: light.name, sizeBytes: light.size, mimeType: light.type });
  if (!ticket.ok) throw new Error(ticket.error);
  await uploadToSignedUrl(ticket.data.upload.signedUrl, light, () => {});
  return ticket.data.upload.path;
}
