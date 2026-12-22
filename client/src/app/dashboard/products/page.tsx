import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { apiFetch, ApiError, type ProductSummary } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { formatNaira } from "@/lib/money";
import { Alert } from "@/components/ui/alert";
import { StatusBadge } from "./status-badge";

export const metadata: Metadata = { title: "Products" };

export default function ProductsPage({ searchParams }: PageProps<"/dashboard/products">) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-[2.4rem] font-medium leading-none tracking-tight sm:text-5xl">Products</h1>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/import" className="hidden h-11 shrink-0 items-center rounded-full border border-sand bg-paper px-5 text-sm font-semibold hover:bg-sand/50 sm:inline-flex">
            Import from CSV
          </Link>
          <Link
            href="/dashboard/products/new"
            className="inline-flex h-11 shrink-0 items-center rounded-full bg-forest px-5 text-sm font-semibold text-cream hover:bg-forest-soft"
          >
            New product
          </Link>
        </div>
      </div>
      <Suspense fallback={<ListSkeleton />}>
        <ProductList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ProductList({ searchParams }: Pick<PageProps<"/dashboard/products">, "searchParams">) {
  await getCurrentUser();
  const deleted = (await searchParams).deleted === "1";

  let products: ProductSummary[];
  try {
    ({ products } = await apiFetch<{ products: ProductSummary[] }>("/products"));
  } catch (error) {
    if (error instanceof ApiError && error.code === "no_store") {
      return (
        <section className="rounded-[1.75rem] border border-dashed border-sand bg-paper/60 p-5">
          <h2 className="text-sm font-semibold text-neutral-900">Create your store first</h2>
          <p className="mt-1 text-sm text-neutral-500">Products live in your store, so set that up and come back.</p>
          <Link
            href="/dashboard/store/new"
            className="mt-4 inline-flex h-10 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
          >
            Create store
          </Link>
        </section>
      );
    }
    return <Alert>{error instanceof ApiError ? error.message : "We couldn't load your products."}</Alert>;
  }

  return (
    <div className="space-y-4">
      {deleted && <Alert tone="success">Product deleted.</Alert>}
      {products.length === 0 ? (
        <section className="rounded-[1.75rem] border border-dashed border-sand bg-paper/60 p-8 text-center">
          <p className="text-3xl" aria-hidden="true">📦</p>
          <h2 className="mt-2 text-sm font-semibold text-neutral-900">No products yet</h2>
          <p className="mt-1 text-sm text-neutral-500">
            Ebooks, templates, courses, presets, beats — upload it once and sell it on repeat.
          </p>
        </section>
      ) : (
        <ul className="divide-y divide-sand overflow-hidden rounded-[1.75rem] border border-sand bg-paper">
          {products.map((p) => (
            <li key={p.id}>
              <Link href={`/dashboard/products/${p.id}`} className="flex items-center gap-4 p-4 hover:bg-cream">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-neutral-100">
                  {p.coverImageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.coverImageUrl} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-neutral-900">{p.title}</p>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {p.fileCount} {p.fileCount === 1 ? "file" : "files"}
                    {p.importId && " · Imported"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-neutral-900">{formatNaira(p.price)}</p>
                  {p.blockedAt ? (
                    <span className="mt-1 inline-block rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">Taken down</span>
                  ) : (
                    <StatusBadge status={p.status} />
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-2" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-20 animate-pulse rounded-2xl bg-neutral-200" />
      ))}
    </div>
  );
}
