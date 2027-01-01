import { DownloadIcon, FileIcon } from "@/components/dashboard/icons";
import type { LessonFile } from "@/lib/api";
import { formatBytes } from "@/lib/money";

/** Files to download. Plain links with no prefetch, because opening one makes a short-lived private link. */
export function PageFiles({ files, href, title = "Files" }: { files: LessonFile[]; href: (file: LessonFile) => string; title?: string }) {
  if (!files.length) return null;
  return (
    <section aria-label={title} className="rounded-2xl border border-sand bg-paper p-5">
      <h2 className="font-semibold">{title}</h2>
      <ul className="mt-2 divide-y divide-sand">
        {files.map((f) => (
          <li key={f.id} className="flex items-center gap-3 py-3">
            <FileIcon className="shrink-0 text-accent" />
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{f.fileName}</span><span className="text-sm text-dust">{formatBytes(f.sizeBytes)}</span></span>
            <a href={href(f)} aria-label={`Download ${f.fileName}`} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-sand px-4 text-sm font-semibold hover:bg-sand/50"><DownloadIcon width={16} height={16} /> Download</a>
          </li>
        ))}
      </ul>
    </section>
  );
}
