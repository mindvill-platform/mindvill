"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { requestUploadAction, setCoverAction } from "@/app/dashboard/products/actions";
import { Blocks } from "@/components/builder/blocks";
import { drawCover } from "@/components/builder/cover";
import type { BuilderDetail } from "@/lib/api";
import { THEMES, isWritten, type ProductDoc } from "@/lib/document";
import { formatNaira } from "@/lib/money";
import { uploadToSignedUrl } from "@/lib/upload";
import { putInStoreAction } from "../actions";
import type { Writing } from "./workspace";

type Props = {
  className: string;
  chatId: string;
  doc: ProductDoc;
  writing: Writing;
  running: boolean;
  product: BuilderDetail["chat"]["product"];
  storeName: string | null;
  onCreated: (productId: string) => void;
  onUpdated: () => Promise<unknown>;
};

/** A cover for the store page. The product is already saved, so if this fails the creator just adds their own. */
async function addCover(productId: string, doc: ProductDoc, by: string) {
  try {
    const file = await drawCover(doc, by);
    if (!file) return;
    const ticket = await requestUploadAction(productId, { kind: "cover", fileName: file.name, sizeBytes: file.size, mimeType: file.type });
    if (!ticket.ok) return;
    await uploadToSignedUrl(ticket.upload.signedUrl, file, () => {});
    await setCoverAction(productId, ticket.upload.path);
  } catch (error) {
    console.error("[builder] Couldn't add the cover:", error);
  }
}

export function ProductPanel({ className, chatId, doc, writing, running, product, storeName, onCreated, onUpdated }: Props) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const theme = THEMES[doc.theme];
  const written = doc.sections.filter((s) => s.body).length;
  const ready = isWritten(doc) && (product !== null || doc.listing !== null);

  async function putInStore() {
    setSaving(true);
    setMessage(null);
    const result = await putInStoreAction(chatId);
    if (!result.ok) {
      setMessage({ tone: "bad", text: result.error });
      setSaving(false);
      return;
    }
    if (result.created) {
      await addCover(result.productId, doc, storeName ?? "");
      await onUpdated(); // so this page knows about the product if they come back to it
      onCreated(result.productId);
    } else {
      setMessage({ tone: "good", text: "The PDF in your store is now this version. Its title, description and price haven't changed." });
      await onUpdated();
    }
    setSaving(false);
  }

  // Keep the section being written in view
  const scroller = useRef<HTMLDivElement>(null);
  const n = writing?.n;
  useEffect(() => {
    if (n) scroller.current?.querySelector(`[data-section="${n}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [n]);

  const button = "inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold";
  return (
    <section aria-label="Your product" className={`min-h-0 flex-col overflow-hidden rounded-[1.5rem] border border-sand bg-white ${className}`}>
      <div className="shrink-0 border-b border-sand bg-paper px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto text-sm text-dust">{written} of {doc.sections.length} written</p>
          {written > 0 && (
            <a href={`/api/builder/${chatId}/pdf`} download className={`${button} border border-sand bg-white hover:bg-sand/40`}>Download PDF</a>
          )}
          {storeName === null ? (
            <Link href="/dashboard/store/new" className={`${button} bg-forest text-cream hover:bg-forest-soft`}>Create your store</Link>
          ) : (
            <button type="button" onClick={putInStore} disabled={!ready || running || saving} className={`${button} bg-forest text-cream hover:bg-forest-soft disabled:opacity-40`}>
              {saving ? "Saving…" : product ? "Update it in my store" : "Put it in my store"}
            </button>
          )}
        </div>
        {message && <p role={message.tone === "bad" ? "alert" : "status"} className={`mt-2 text-sm ${message.tone === "bad" ? "text-clay" : "text-forest"}`}>{message.text}</p>}
        {product && (
          <p className="mt-2 text-sm text-dust">
            In your store {product.status === "published" ? "and live" : "as a draft"}: <Link href={`/dashboard/products/${product.id}`} className="font-semibold text-accent">{product.title}</Link>
          </p>
        )}
      </div>

      <div ref={scroller} className="printed min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white text-ink">
        <div className="px-6 pb-10 pt-16 text-white sm:px-10" style={{ background: theme.main }}>
          <span className="block h-1 w-11" style={{ background: theme.accent }} />
          <p className="font-display mt-5 text-3xl font-medium leading-tight sm:text-4xl">{doc.title}</p>
          <p className="mt-3 text-white/85">{doc.subtitle}</p>
          {storeName && <p className="mt-12 text-sm font-semibold">{storeName}</p>}
        </div>
        <div className="divide-y divide-sand px-6 sm:px-10">
          {doc.sections.map((s, i) => {
            const now = writing?.n === i + 1 ? writing.text : null;
            const body = now ?? s.body;
            return (
              <article key={`${i}-${s.title}`} data-section={i + 1} className="scroll-mt-2 py-8">
                <p className="text-xs font-semibold text-dust">{i + 1}</p>
                <h2 className="font-display mt-1 text-2xl font-medium leading-snug" style={{ color: theme.main }}>{s.title}</h2>
                {body ? <Blocks text={body} skipTitle={s.title} className="mt-4 text-[0.95rem] leading-relaxed text-ink" /> : <p className="mt-2 text-sm text-dust">{s.summary}</p>}
                {now !== null && <span aria-hidden="true" className="mt-2 inline-block h-4 w-2 animate-pulse bg-accent" />}
              </article>
            );
          })}
        </div>
        {doc.listing && (
          <div className="m-4 rounded-2xl bg-cream p-5 sm:m-6">
            <p className="text-sm text-dust">On your store page</p>
            <p className="mt-2 text-lg font-semibold">{doc.listing.title}</p>
            <p className="font-semibold text-forest">{formatNaira(doc.listing.price)}</p>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">{doc.listing.description}</p>
          </div>
        )}
      </div>
    </section>
  );
}
