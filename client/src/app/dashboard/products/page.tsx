import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { apiFetch, ApiError, type ProductSummary } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getMyStore } from "@/lib/data";
import { Alert } from "@/components/ui/alert";
import { PageWorking } from "@/components/ui/working";
import { ProductGrid } from "./product-grid";

export const metadata: Metadata = { title: "Products" };

export default function ProductsPage({ searchParams }: PageProps<"/dashboard/products">) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-[1.9rem] font-medium leading-tight tracking-tight sm:text-[2.2rem]">Products</h1>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/import" className="hidden h-11 shrink-0 items-center rounded-full border border-sand bg-paper px-5 text-sm font-semibold hover:bg-sand/50 sm:inline-flex">
            Import from CSV
          </Link>
          <Link
            href="/dashboard/products/new"
            className="inline-flex h-11 shrink-0 items-center rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark"
          >
            New product
          </Link>
        </div>
      </div>
      <Suspense fallback={<PageWorking className="h-80" />}>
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
        <section className="rounded-2xl border border-dashed border-sand bg-paper/60 p-5">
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
        <section className="rounded-2xl border border-dashed border-sand bg-paper/60 p-8 text-center">
          <p className="text-3xl" aria-hidden="true">📦</p>
          <h2 className="mt-2 text-sm font-semibold text-neutral-900">No products yet</h2>
          <p className="mt-1 text-sm text-neutral-500">
            Ebooks, templates, presets, beats: upload it once and sell it as many times as you like.
          </p>
        </section>
      ) : (
        <ProductGrid products={products} storeSlug={(await getMyStore())?.slug ?? null} />
      )}
    </div>
  );
}
