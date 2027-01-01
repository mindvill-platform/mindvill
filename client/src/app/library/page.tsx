import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { apiFetch, type LibraryPurchase } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { formatNaira } from "@/lib/money";
import { Cover, StorefrontShell } from "@/components/storefront/parts";

export const metadata: Metadata = { title: "Your library", robots: { index: false } };

const OPEN = { digital: "Open files →", service: "See the details →", course: "Go to the course →" };

export default function LibraryPage() {
  return (
    <StorefrontShell>
      <div className="mx-auto max-w-5xl pt-6 sm:pt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-harbour">Library</p>
            <h1 className="font-display mt-2 text-[2.4rem] font-medium leading-none tracking-tight sm:text-5xl">Your purchases</h1>
          </div>
          <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-harbour">
            <Link href="/community" className="hover:text-navy">Your communities →</Link>
            <Link href="/dashboard" className="hover:text-navy">Seller dashboard →</Link>
          </p>
        </div>
        <Suspense fallback={<Skeleton />}>
          <Purchases />
        </Suspense>
      </div>
    </StorefrontShell>
  );
}

async function Purchases() {
  const user = await getCurrentUser();
  const { purchases } = await apiFetch<{ purchases: LibraryPurchase[] }>("/library");

  if (purchases.length === 0) {
    return (
      <section className="mt-8 rounded-3xl border border-ice bg-frost p-8 text-center sm:p-12">
        <h2 className="font-display text-2xl font-medium">Nothing here yet</h2>
        <p className="mx-auto mt-2 max-w-md text-slate-ink">
          Things you buy with <span className="font-medium text-navy">{user.email}</span> show up here. Bought with another
          email? Use the link in your receipt, or log in with that email.
        </p>
      </section>
    );
  }

  return (
    <ul className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
      {purchases.map((p) => (
        <li key={p.id}>
          <Link
            href={`/download/${p.accessToken}`}
            className="group block overflow-hidden rounded-3xl border border-ice bg-frost transition-transform hover:-translate-y-1"
          >
            <Cover product={p.product} />
            <div className="p-4">
              <h2 className="line-clamp-2 font-semibold leading-snug">{p.product.title}</h2>
              <p className="mt-1 truncate text-sm text-slate-ink">{p.store.name}</p>
              {p.amount > 0 && <p className="tabular text-sm text-slate-ink">{formatNaira(p.amount)}</p>}
              <p className="mt-3 text-sm font-semibold text-brand group-hover:text-brand-dark">{OPEN[p.product.kind]}</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Skeleton() {
  return (
    <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="aspect-[3/4] animate-pulse rounded-3xl bg-frost/70" />
      ))}
    </div>
  );
}
