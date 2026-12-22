import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getStorefrontProduct } from "@/lib/storefront";
import { createClient } from "@/lib/supabase/server";
import { productPath } from "@/lib/site";
import { StorefrontShell } from "@/components/storefront/parts";
import { ReportForm } from "./report-form";

export const metadata: Metadata = { title: "Report this product", robots: { index: false } };

export default function ReportPage({ params }: PageProps<"/creator/[store]/[product]/report">) {
  return (
    <StorefrontShell>
      <div className="mx-auto max-w-xl">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-[2rem] bg-frost/60" />}>
          <Report params={params} />
        </Suspense>
      </div>
    </StorefrontShell>
  );
}

async function Report({ params }: Pick<PageProps<"/creator/[store]/[product]/report">, "params">) {
  const { store: s, product: p } = await params;
  const data = await getStorefrontProduct(s, p);
  if (!data) notFound();
  const { store, product } = data;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const email = typeof claims?.claims.email === "string" ? claims.claims.email : null;

  return (
    <>
      <Link href={productPath(store.slug, product.slug)} className="text-sm font-semibold text-harbour hover:text-navy">
        ← {product.title}
      </Link>
      <h1 className="font-display mt-3 text-[2.2rem] font-medium leading-tight tracking-tight">Report this product</h1>
      <p className="mt-2 text-slate-ink">
        Tell us what&apos;s wrong with <span className="font-semibold text-navy">{product.title}</span> by {store.name}. Our team reviews every
        report. We don&apos;t share who reported it with the seller.
      </p>
      <section className="mt-6 rounded-[2rem] border border-ice bg-frost/80 p-5 backdrop-blur sm:p-7">
        <ReportForm productId={product.id} signedInEmail={email} backHref={productPath(store.slug, product.slug)} />
      </section>
    </>
  );
}
