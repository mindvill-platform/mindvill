import { PageWorking } from "@/components/ui/working";
import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ProductForm } from "../product-form";
import { createProductAction } from "../actions";
import { PRODUCT_TYPES, TypePicker } from "./type-picker";
import { getFeeTerms, getProPlan, getTeaching } from "@/lib/data";
import type { ProductKind } from "@/lib/api";
import { CoursePitch } from "./course-pitch";
import { ArrowIcon, SparkIcon } from "@/components/dashboard/icons";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "New product" };

const NEW: Record<ProductKind, { title: string; next: string }> = {
  digital: { title: "New digital product", next: "Start with the basics. You’ll upload your files and a cover next." },
  service: { title: "New service", next: "Describe the work, set your price and say what happens after someone pays. You can add a cover next." },
  course: { title: "New course", next: "Start with the name and the price. You’ll write your lessons and add a cover next." },
};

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
        <p className="mt-1 text-sm text-neutral-500">Choose what fits best. You can’t change it later.</p>
        <Link
          href="/dashboard/builder"
          className="mt-6 flex items-center gap-4 rounded-2xl border border-cream/10 bg-forest p-5 text-cream hover:bg-forest-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <SparkIcon className="shrink-0 text-accent-light" width={26} height={26} />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Need an idea? Build a digital product with AI</span>
            <span className="mt-0.5 block text-sm text-cream/75">Talk it through and get a first draft in your store. Part of Pro.</span>
          </span>
          <ArrowIcon className="shrink-0" />
        </Link>
        <TypePicker />
      </div>
    );
  }

  const kind = chosen.id as ProductKind;
  if (kind === "course") {
    const [pro, teaching] = await Promise.all([getProPlan(), getTeaching()]);
    if (!teaching.allowed) return <CoursePitch open={Boolean(pro?.open)} ended={teaching.until !== null} />;
  }
  const words = NEW[kind];
  return (
    <div className="mx-auto max-w-lg">
      <Link href="/dashboard/products/new" className="text-sm text-neutral-500 hover:text-neutral-800">
        ← Choose something else
      </Link>
      <h1 className="mt-3 font-display text-[2rem] font-medium leading-tight text-ink">{words.title}</h1>
      <p className="mt-1 text-sm text-neutral-500">
        {words.next}
      </p>
      <div className="mt-6 rounded-2xl border border-sand bg-paper p-5 sm:p-6">
        <ProductForm kind={kind} isNew action={createProductAction} submitLabel="Continue" pendingLabel="Creating…" fees={await getFeeTerms()} />
      </div>
    </div>
  );
}
