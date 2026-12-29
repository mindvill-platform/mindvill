"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { squarePicture } from "@/lib/square-picture";
import { uploadToSignedUrl } from "@/lib/upload";
import { removePictureAction, requestPictureUploadAction, setPictureAction } from "./actions";

const TYPES = ["image/jpeg", "image/png", "image/webp"];

export function PictureUploader({ storeName, url }: { storeName: string; url: string | null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(work: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError(null);
    setBusy(true);
    try {
      const done = await work();
      if (!done.ok) setError(done.error);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  const upload = (chosen: File) =>
    run(async () => {
      if (!TYPES.includes(chosen.type)) return { ok: false, error: "Use a JPG, PNG or WebP image." };
      const file = await squarePicture(chosen);
      const ticket = await requestPictureUploadAction({ fileName: file.name, sizeBytes: file.size, mimeType: file.type });
      if (!ticket.ok) return ticket;
      await uploadToSignedUrl(ticket.upload.signedUrl, file, () => {});
      return setPictureAction(ticket.upload.path);
    });

  return (
    <div className="space-y-3">
      {error && <Alert>{error}</Alert>}
      <div className="flex items-center gap-4">
        <div className={`h-20 w-20 shrink-0 overflow-hidden rounded-full border border-sand bg-sand ${busy ? "animate-pulse" : ""}`}>
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="Your store picture" className="h-full w-full object-cover" />
          ) : (
            <span aria-hidden className="font-display grid h-full w-full place-items-center bg-forest text-3xl font-medium text-white">
              {storeName.trim().charAt(0).toUpperCase()}
            </span>
          )}
        </div>
        <div>
          <p className="text-sm font-medium text-ink">Store picture</p>
          <p className="mt-0.5 text-xs text-dust">Your face or your logo. We use the middle square of the picture.</p>
          <div className="mt-2 flex items-center gap-3">
            <label className={`inline-flex rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-800 focus-within:outline-2 focus-within:outline-brand ${busy ? "opacity-60" : "cursor-pointer hover:bg-cream"}`}>
              {busy ? "Saving…" : url ? "Change picture" : "Add a picture"}
              <input
                type="file"
                accept={TYPES.join(",")}
                className="sr-only"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) upload(file);
                }}
              />
            </label>
            {url && !busy && (
              <button type="button" onClick={() => run(removePictureAction)} className="text-sm font-medium text-red-600 hover:underline">
                Remove
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
