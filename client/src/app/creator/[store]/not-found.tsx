import Link from "next/link";
import { StorefrontShell } from "@/components/storefront/parts";
import { brand } from "@/lib/brand";

export default function StoreNotFound() {
  return (
    <StorefrontShell>
      <section className="mx-auto mt-16 max-w-lg rounded-[2rem] border border-ice bg-frost/85 p-8 text-center backdrop-blur sm:mt-24 sm:p-10">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-slate-ink">Not found</p>
        <h1 className="font-display mt-3 text-4xl font-medium leading-tight">We couldn’t find that page.</h1>
        <p className="mt-3 text-slate-ink">
          The link may have a typo, or the seller may have changed or removed it. Ask whoever sent it to you for the latest link.
        </p>
        <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-full bg-navy px-5 text-sm font-semibold text-frost hover:bg-navy-soft">
          Go to {brand.name}
        </Link>
      </section>
    </StorefrontShell>
  );
}
