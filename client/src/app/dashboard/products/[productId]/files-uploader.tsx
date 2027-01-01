"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import type { ProductFile } from "@/lib/api";
import { formatBytes } from "@/lib/money";
import { uploadToSignedUrl } from "@/lib/upload";
import { confirmFileAction, deleteFileAction, fileDownloadAction, requestUploadAction } from "../actions";
import { FileIcon } from "@/components/dashboard/icons";
import { Alert } from "@/components/ui/alert";

type Uploading = { name: string; progress: number };

/** lessonId: these files go with one page of a course. readOnly: shows them without a way to add or remove. */
export function FilesUploader({ productId, files, maxMb, lessonId, readers = "Buyers", readOnly = false }: { productId: string; files: Pick<ProductFile, "id" | "fileName" | "sizeBytes">[]; maxMb: number; lessonId?: string; readers?: string; readOnly?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<Uploading | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function uploadAll(list: FileList) {
    setError(null);
    for (const file of Array.from(list)) {
      if (file.size > maxMb * 1024 * 1024) {
        setError(`"${file.name}" is ${formatBytes(file.size)}. Files can be up to ${maxMb} MB.`);
        continue;
      }
      setUploading({ name: file.name, progress: 0 });
      const ticket = await requestUploadAction(productId, {
        kind: "file",
        fileName: file.name,
        sizeBytes: file.size,
        mimeType: file.type || "application/octet-stream",
      });
      if (!ticket.ok) {
        setError(ticket.error);
        continue;
      }
      try {
        await uploadToSignedUrl(ticket.upload.signedUrl, file, (p) => setUploading({ name: file.name, progress: p }));
      } catch (e) {
        setError(`"${file.name}": ${(e as Error).message}`);
        continue;
      }
      const saved = await confirmFileAction(productId, {
        path: ticket.upload.path,
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        ...(lessonId ? { lessonId } : {}),
      });
      if (!saved.ok) setError(saved.error);
    }
    setUploading(null);
    if (input.current) input.current.value = "";
  }

  function remove(file: { id: string; fileName: string }) {
    if (!confirm(`Remove "${file.fileName}"? ${readers} will no longer get it.`)) return;
    setBusyId(file.id);
    startTransition(async () => {
      const res = await deleteFileAction(productId, file.id);
      if (!res.ok) setError(res.error);
      setBusyId(null);
    });
  }

  async function download(file: { id: string }) {
    setBusyId(file.id);
    const res = await fileDownloadAction(productId, file.id);
    setBusyId(null);
    if (res.ok) window.location.assign(res.url);
    else setError(res.error);
  }

  return (
    <div className="space-y-3">
      {error && <Alert>{error}</Alert>}

      {files.length > 0 && (
        <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
          {files.map((file) => (
            <li key={file.id} className="flex items-center gap-3 px-3 py-2.5">
              <FileIcon className="shrink-0 text-dust" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-neutral-900">{file.fileName}</p>
                <p className="text-xs text-neutral-500">{formatBytes(file.sizeBytes)}</p>
              </div>
              <button
                type="button"
                onClick={() => download(file)}
                disabled={busyId === file.id}
                className="rounded px-2 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-100 disabled:opacity-50"
              >
                Download
              </button>
              {!readOnly && <button
                type="button"
                onClick={() => remove(file)}
                disabled={busyId === file.id}
                className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                Remove
              </button>}
            </li>
          ))}
        </ul>
      )}

      {readOnly ? null : uploading ? (
        <div className="rounded-lg border border-neutral-200 p-3" aria-live="polite">
          <div className="flex justify-between text-xs text-neutral-600">
            <span className="truncate pr-2">Uploading {uploading.name}</span>
            <span>{Math.round(uploading.progress * 100)}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-100">
            <div className="h-full bg-brand transition-[width]" style={{ width: `${uploading.progress * 100}%` }} />
          </div>
        </div>
      ) : (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-neutral-300 px-4 py-6 text-center hover:border-brand hover:bg-brand/5">
          <span className="text-sm font-semibold text-brand">Choose files to upload</span>
          <span className="mt-1 text-xs text-neutral-500">Documents, images, audio, video, ZIP… up to {maxMb} MB each</span>
          <input
            ref={input}
            type="file"
            multiple
            className="sr-only"
            aria-label="Upload product files"
            onChange={(e) => e.target.files?.length && uploadAll(e.target.files)}
          />
        </label>
      )}
      {!readOnly && <p className="text-xs text-neutral-500">
        By uploading, you confirm that you made this or have the right to sell it. See what{" "}
        <Link href="/legal/prohibited" target="_blank" className="font-medium text-brand underline-offset-2 hover:underline">can&apos;t be sold</Link>.
      </p>}
    </div>
  );
}
