import Link from "next/link";
import type { ReactNode } from "react";
import type { PublicProduct, PublicStore } from "@/lib/storefront";
import { accessLabel } from "@/lib/course-access";
import { formatNaira } from "@/lib/money";
import { Logo } from "@/components/marketing/logo";
import { productPath } from "@/lib/site";
import { ThemeToggle } from "@/components/theme";
import { LegalLinks } from "@/components/legal/legal-links";

export function StorefrontShell({ children }: { children: ReactNode }) {
  return (
    <div className="storefront-bg flex min-h-full flex-1 flex-col text-navy">
      <div className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-8">{children}</div>
      <footer className="border-t border-ice/80 bg-frost/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-slate-ink sm:px-6 lg:px-8">
          <p className="flex items-baseline gap-2">
            Powered by <Link href="/"><Logo className="h-4" /></Link>
          </p>
          <Link href="/signup" className="font-semibold text-harbour hover:text-navy">
            Sell your own products and services →
          </Link>
          <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs">
            <LegalLinks linkClass="hover:text-navy" />
            <ThemeToggle />
          </div>
        </div>
      </footer>
    </div>
  );
}

export function StoreMark({ store, size = "lg" }: { store: PublicStore; size?: "sm" | "lg" }) {
  const letter = store.name.trim().charAt(0).toUpperCase() || "M";
  const box = size === "lg" ? "h-20 w-20 text-4xl sm:h-24 sm:w-24 sm:text-5xl" : "h-8 w-8 text-base";
  return store.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={store.logoUrl} alt="" className={`${box} shrink-0 rounded-full object-cover ring-4 ring-frost/70`} />
  ) : (
    <span
      aria-hidden="true"
      className={`${box} font-display flex shrink-0 items-center justify-center rounded-full bg-navy font-medium text-frost ring-4 ring-frost/60`}
    >
      {letter}
    </span>
  );
}

/** Square cover, or a typographic placeholder in the store palette. */
export function Cover({
  product,
  className = "",
  size = "lg",
}: {
  product: Pick<PublicProduct, "title" | "coverImageUrl">;
  className?: string;
  /** sm: a small thumbnail, showing only the first letter */
  size?: "sm" | "lg";
}) {
  if (product.coverImageUrl) {
    return (
      // Covers live on Supabase's public bucket; next/image would need the project host configured
      // eslint-disable-next-line @next/next/no-img-element
      <img src={product.coverImageUrl} alt="" className={`aspect-square w-full object-cover ${className}`} />
    );
  }
  return (
    <div
      aria-hidden="true"
      className={`relative flex aspect-square w-full items-end overflow-hidden bg-[linear-gradient(160deg,#0b1230_0%,#1a2452_70%,#2f4bb8_130%)] p-5 ${className}`}
    >
      {size === "sm" ? (
        <span className="font-display absolute inset-0 flex items-center justify-center text-5xl font-medium text-frost/90">
          {product.title.trim().charAt(0).toUpperCase()}
        </span>
      ) : (
        <>
          <span className="font-display absolute -right-3 -top-6 text-[9rem] font-medium leading-none text-frost/10">
            {product.title.trim().charAt(0).toUpperCase()}
          </span>
          <span className="font-display relative line-clamp-3 text-2xl font-medium leading-tight text-frost">{product.title}</span>
        </>
      )}
    </div>
  );
}

export function ProductCard({ storeSlug, product }: { storeSlug: string; product: PublicProduct }) {
  return (
    <Link
      href={productPath(storeSlug, product.slug)}
      className="group block overflow-hidden rounded-3xl border border-ice bg-frost shadow-[0_20px_40px_-32px_rgba(11,18,48,0.6)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_28px_50px_-30px_rgba(11,18,48,0.75)]"
    >
      <div className="overflow-hidden">
        <Cover product={product} className="transition-transform duration-500 group-hover:scale-[1.03]" />
      </div>
      <div className="flex items-start justify-between gap-3 p-4 sm:p-5">
        <div className="min-w-0">
          <h3 className="line-clamp-2 font-semibold leading-snug">{product.title}</h3>
          {product.kind !== "digital" && <p className="mt-1 text-sm text-slate-ink">{product.kind === "service" ? "Service" : "Online course"}</p>}
        </div>
        <p className="font-display tabular max-w-[45%] shrink-0 text-right text-lg font-medium leading-snug">{product.courseAccess ? accessLabel(product.courseAccess, product.price) : formatNaira(product.price)}</p>
      </div>
    </Link>
  );
}
