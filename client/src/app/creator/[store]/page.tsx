import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStorefront, summary } from "@/lib/storefront";
import { storeUrl } from "@/lib/site";
import { ProductCard, StoreMark, StorefrontShell } from "@/components/storefront/parts";
import { ShareButton } from "@/components/storefront/share-button";
import { brand } from "@/lib/brand";

export async function generateMetadata({ params }: PageProps<"/creator/[store]">): Promise<Metadata> {
  const { store: slug } = await params;
  const data = await getStorefront(slug);
  // Crawlers (WhatsApp, Google…) wait for metadata, so this gives them a real 404 status.
  // Browsers get the streamed page with the not-found UI and a noindex tag.
  if (!data) notFound();
  const { store, products } = data;
  const description =
    summary(store.bio) ?? `${products.length} ${products.length === 1 ? "product" : "products"} from ${store.name} on ${brand.name}.`;
  const cover = products.find((p) => p.coverImageUrl)?.coverImageUrl;
  const image = store.logoUrl ?? cover;
  return {
    title: { absolute: `${store.name} · ${brand.name}` },
    description,
    alternates: { canonical: storeUrl(store.slug) },
    openGraph: { title: store.name, description, url: storeUrl(store.slug), siteName: brand.name, ...(image ? { images: [image] } : {}) },
    twitter: { card: cover && !store.logoUrl ? "summary_large_image" : "summary", title: store.name, description },
  };
}

export default function StorePage({ params }: PageProps<"/creator/[store]">) {
  return (
    <StorefrontShell>
      <Suspense fallback={<StoreSkeleton />}>
        <Store params={params} />
      </Suspense>
    </StorefrontShell>
  );
}

async function Store({ params }: Pick<PageProps<"/creator/[store]">, "params">) {
  const { store: slug } = await params;
  const data = await getStorefront(slug);
  if (!data) notFound();
  const { store, products } = data;

  return (
    <>
      <header className="animate-rise flex flex-col items-center pb-10 pt-8 text-center sm:pb-14 sm:pt-12">
        <StoreMark store={store} />
        <h1 className="font-display mt-5 max-w-3xl text-[2.6rem] font-medium leading-[1.02] tracking-tight text-navy sm:text-6xl">
          {store.name}
        </h1>
        {store.bio && <p className="mt-4 max-w-xl text-[1.05rem] leading-relaxed text-navy/80">{store.bio}</p>}
        <div className="mt-6 flex items-center gap-3">
          <span className="rounded-full bg-frost/60 px-3 py-1 text-sm font-medium text-slate-ink backdrop-blur">
            {products.length} {products.length === 1 ? "product" : "products"}
          </span>
          <ShareButton title={store.name} url={storeUrl(store.slug)} />
        </div>
      </header>

      {products.length === 0 ? (
        <section className="mx-auto max-w-md rounded-3xl border border-dashed border-tide bg-frost/70 p-8 text-center">
          <h2 className="font-display text-2xl font-medium">Nothing for sale just yet</h2>
          <p className="mt-2 text-slate-ink">{store.name} is getting their first products ready. Check back soon.</p>
        </section>
      ) : (
        <ul className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3 lg:gap-7">
          {products.map((product, i) => (
            <li key={product.id} className="animate-rise" style={{ animationDelay: `${80 + i * 60}ms` }}>
              <ProductCard storeSlug={store.slug} product={product} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function StoreSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="flex flex-col items-center pb-14 pt-12">
        <div className="h-24 w-24 animate-pulse rounded-full bg-frost/40" />
        <div className="mt-5 h-12 w-72 max-w-full animate-pulse rounded-xl bg-frost/40" />
      </div>
      <div className="grid gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="aspect-[4/5] animate-pulse rounded-3xl bg-frost/60" />
        ))}
      </div>
    </div>
  );
}
