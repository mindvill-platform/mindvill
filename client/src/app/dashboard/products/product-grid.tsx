"use client";

import Link from "next/link";
import { useState } from "react";
import type { ProductStatus, ProductSummary } from "@/lib/api";
import { accessLabel } from "@/lib/course-access";
import { formatNaira } from "@/lib/money";
import { productUrl } from "@/lib/site";
import { BoxIcon, CheckIcon, PencilIcon, SearchIcon, ShareIcon } from "@/components/dashboard/icons";
import { StatusBadge } from "./status-badge";

const FILTERS: { value: ProductStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Drafts" },
  { value: "archived", label: "Archived" },
];
const MANY = 8;

export function ProductGrid({ products, storeSlug }: { products: ProductSummary[]; storeSlug: string | null }) {
  const [filter, setFilter] = useState<ProductStatus | "all">("all");
  const [text, setText] = useState("");
  const count = (value: ProductStatus | "all") => products.filter((p) => value === "all" || p.status === value).length;
  const shown = products.filter((p) => (filter === "all" || p.status === filter) && p.title.toLowerCase().includes(text.trim().toLowerCase()));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Which products" className="-mx-1 flex gap-1 overflow-x-auto px-1">
          {FILTERS.filter((f) => f.value === "all" || count(f.value)).map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={`h-9 shrink-0 rounded-lg border px-3 text-sm font-medium ${filter === f.value ? "border-sand bg-paper text-ink" : "border-transparent text-dust hover:text-ink"}`}
            >
              {f.label} <span className="tabular text-dust">{count(f.value)}</span>
            </button>
          ))}
        </div>
        {products.length > MANY && (
          <label className="flex h-9 w-full items-center gap-2 rounded-lg border border-sand bg-paper px-3 focus-within:border-accent sm:w-60">
            <SearchIcon width={17} height={17} className="shrink-0 text-dust" />
            <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Find a product" placeholder="Find a product" className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-dust sm:text-sm" />
          </label>
        )}
      </div>
      {shown.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:gap-4 xl:grid-cols-3">
          {shown.map((p) => <ProductCard key={p.id} product={p} link={storeSlug && p.status === "published" && !p.blockedAt && p.courseAccess !== "private" ? productUrl(storeSlug, p.slug) : null} />)}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-sand p-8 text-center text-dust">No products match that.</p>
      )}
    </div>
  );
}

const plural = (n: number, noun: string) => `${n} ${n === 1 ? noun : `${noun}s`}`;
const contentsText = (p: ProductSummary) => (p.kind === "service" ? "Service" : p.kind === "course" ? `Course, ${plural(p.lessonCount, "page")}` : plural(p.fileCount, "file"));

/** The product as a folder, with its cover tucked inside. Pointing at it lifts the cover out. */
function ProductCard({ product: p, link }: { product: ProductSummary; link: string | null }) {
  return (
    <li className="group relative flex flex-col rounded-2xl border border-sand bg-paper p-4 transition-[border-color,box-shadow] duration-200 hover:border-ink/20 hover:shadow-[0_18px_36px_-26px_rgba(0,0,0,.5)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <span aria-hidden="true" className="relative mt-3 block h-20 w-26">
          <span className="absolute left-0 top-0 h-6 w-11 rounded-t-lg bg-sand" />
          <span className="absolute inset-x-0 bottom-0 top-2.5 rounded-lg rounded-tl-none bg-sand" />
          <span className="absolute inset-x-3 top-0.5 grid h-16 place-items-center overflow-hidden rounded-md border border-dust/25 bg-cream text-dust shadow-sm transition-transform duration-300 ease-out group-hover:-translate-y-3 group-hover:-rotate-2">
            {p.coverImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.coverImageUrl} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
            ) : <BoxIcon width={22} height={22} className="-mt-5" />}
          </span>
          <span className="absolute inset-x-0 bottom-0 h-11 rounded-lg border border-dust/15 bg-gradient-to-b from-paper to-cream shadow-[0_-1px_3px_rgba(0,0,0,.08)]">
            <span className="absolute bottom-2.5 right-2.5 h-0.5 w-5 rounded bg-dust/50" />
          </span>
        </span>
        <StatusBadge status={p.status} blocked={!!p.blockedAt} />
      </div>
      <h2 className="mt-4 line-clamp-2 font-semibold leading-snug [overflow-wrap:anywhere]">
        <Link href={p.kind === "course" ? `/dashboard/courses/${p.id}` : `/dashboard/products/${p.id}`} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-accent">{p.title}</Link>
      </h2>
      <p className="mb-4 mt-1 text-sm text-dust">
        <span className="font-semibold text-ink">{p.courseAccess ? accessLabel(p.courseAccess, p.price) : formatNaira(p.price)}</span> · {contentsText(p)}{p.importId && " · Imported"}
      </p>
      <div className="mt-auto flex gap-2">
        {link && <ShareLink title={p.title} url={link} />}
        <span className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-dust group-hover:text-ink ${link ? "px-4" : "flex-1 border border-sand"}`}>
          <PencilIcon width={16} height={16} /> Edit
        </span>
      </div>
    </li>
  );
}

function ShareLink({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) window.prompt("Copy this link", url);
    }
  }
  return (
    <button type="button" onClick={share} aria-label={`Share ${title}`} className="relative z-10 inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-sand bg-sand/40 text-sm font-semibold hover:bg-sand/80">
      {copied ? <CheckIcon width={16} height={16} /> : <ShareIcon width={16} height={16} />} {copied ? "Link copied" : "Share"}
    </button>
  );
}
