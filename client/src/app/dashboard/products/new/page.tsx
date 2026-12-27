import { PageWorking } from "@/components/ui/working";
import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ProductForm } from "../product-form";
import { createProductAction } from "../actions";
import { PRODUCT_TYPES, TypePicker } from "./type-picker";
import { getFeeTerms } from "@/lib/data";
import { ArrowIcon, SparkIcon } from "@/components/dashboard/icons";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "New product" };

export default function NewProductPage({ searchParams }: PageProps<"/dashboard/products/new">) {
  return (
    <Suspense fallback={<PageWorking className="h-96" />}>
      <NewProduct searchParams={searchParams} />
    </Suspense>
  );
}

async function NewProduct({ searchParams }: Pick<PageProps<"/dashboard/products/new">, "searchParams">) {
  const { type } = await searchParams;
  await getCurrentUser();
  const chosen = PRODUCT_TYPES.find((t) => t.id === type && t.available);

  if (!chosen) {
    return (
      <div className="mx-auto max-w-3xl">
        <Link href="/dashboard/products" className="text-sm text-neutral-500 hover:text-neutral-800">
          ← Products
        </Link>
        <h1 className="mt-3 font-display text-[2rem] font-medium leading-tight text-ink">What are you selling?</h1>
        <p className="mt-1 text-sm text-neutral-500">Pick a product type. You can’t change it later, so choose the one that fits best.</p>
        <Link
          href="/dashboard/builder"
          className="mt-6 flex items-center gap-4 rounded-2xl border border-cream/10 bg-forest p-5 text-cream hover:bg-forest-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <SparkIcon className="shrink-0 text-accent-light" width={26} height={26} />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Nothing to sell yet? Let AI build it</span>
            <span className="mt-0.5 block text-sm text-cream/75">Describe an idea, or ask for one, and it writes the product. Part of Pro.</span>
          </span>
          <ArrowIcon className="shrink-0" />
        </Link>
        <TypePicker />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg">
      <Link href="/dashboard/products/new" className="text-sm text-neutral-500 hover:text-neutral-800">
        ← Product types
      </Link>
      <p className="mt-3 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-accent">{chosen.name}</p>
      <h1 className="mt-1 font-display text-[2rem] font-medium leading-tight text-ink">New product</h1>
      <p className="mt-1 text-sm text-neutral-500">Start with the basics. You’ll upload files and a cover on the next step.</p>
      <div className="mt-6 rounded-2xl border border-sand bg-paper p-5 sm:p-6">
        <ProductForm action={createProductAction} submitLabel="Continue" pendingLabel="Creating…" fees={await getFeeTerms()} />
      </div>
    </div>
  );
}
