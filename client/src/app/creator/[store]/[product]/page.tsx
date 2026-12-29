import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PlayIcon } from "@/components/dashboard/icons";
import { getStorefrontProduct, summary, type PublicProductDetail } from "@/lib/storefront";
import { formatBytes, formatNaira } from "@/lib/money";
import { productPath, productUrl, storePath } from "@/lib/site";
import { Cover, ProductCard, StoreMark, StorefrontShell } from "@/components/storefront/parts";
import { ShareButton } from "@/components/storefront/share-button";
import { brand } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";
import { BuyForm } from "./buy-form";

export async function generateMetadata({ params }: PageProps<"/creator/[store]/[product]">): Promise<Metadata> {
  const { store: s, product: p } = await params;
  const data = await getStorefrontProduct(s, p);
  // Crawlers (WhatsApp, Google…) wait for metadata, so this gives them a real 404 status.
  // Browsers get the streamed page with the not-found UI and a noindex tag.
  if (!data) notFound();
  const { store, product } = data;
  const title = `${product.title} · ${formatNaira(product.price)}`;
  const description = summary(product.description) ?? `${product.title} by ${store.name} on ${brand.name}.`;
  const url = productUrl(store.slug, product.slug);
  return {
    title: { absolute: `${product.title} · ${store.name}` },
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: `${store.name} on ${brand.name}`,
      ...(product.coverImageUrl ? { images: [{ url: product.coverImageUrl, width: 1200, height: 1200, alt: product.title }] } : {}),
    },
    twitter: { card: product.coverImageUrl ? "summary_large_image" : "summary", title, description },
  };
}

export default function ProductPage({ params }: PageProps<"/creator/[store]/[product]">) {
  return (
    <StorefrontShell>
      <Suspense fallback={<ProductSkeleton />}>
        <Product params={params} />
      </Suspense>
    </StorefrontShell>
  );
}

async function Product({ params }: Pick<PageProps<"/creator/[store]/[product]">, "params">) {
  const { store: s, product: p } = await params;
  const data = await getStorefrontProduct(s, p);
  if (!data) notFound();
  const { store, product, checkout, moreFromStore } = data;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const email = typeof claims?.claims.email === "string" ? claims.claims.email : "";
  const { fileCount, totalBytes, kinds, lessons } = product.contents;
  const free = product.price === 0;
  const videos = lessons.filter((l) => l.hasVideo).length;
  const { kind } = product;
  const ready = kind === "service" || (kind === "course" ? lessons.length > 0 : fileCount > 0);
  const noun = kind === "digital" ? "product" : kind;

  return (
    <>
      <nav aria-label="Breadcrumb" className="animate-rise">
        <Link
          href={storePath(store.slug)}
          className="inline-flex items-center gap-2.5 rounded-full bg-frost/70 py-1 pl-1 pr-4 text-sm font-semibold text-navy backdrop-blur transition-colors hover:bg-frost"
        >
          <StoreMark store={store} size="sm" />
          {store.name}
        </Link>
      </nav>

      <article className="mt-6 grid gap-8 lg:mt-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14">
        <div className="animate-rise lg:sticky lg:top-8 lg:self-start" style={{ animationDelay: "60ms" }}>
          <div className="overflow-hidden rounded-[2rem] border border-ice/80 bg-frost shadow-[0_40px_80px_-48px_rgba(11,18,48,0.8)]">
            <Cover product={product} />
          </div>
        </div>

        <div className="animate-rise" style={{ animationDelay: "120ms" }}>
          <h1 className="font-display text-[2.3rem] font-medium leading-[1.05] tracking-tight sm:text-5xl">{product.title}</h1>
          <p className="font-display tabular mt-4 text-4xl font-medium text-harbour">{formatNaira(product.price)}</p>

          <div className="mt-7 rounded-3xl border border-ice bg-frost/80 p-5 backdrop-blur">
            {checkout.open && ready ? (
              <BuyForm kind={kind} productId={product.id} price={product.price} total={checkout.total} fee={checkout.fee} email={email} />
            ) : (
              <>
                <button
                  type="button"
                  disabled
                  aria-describedby="buy-note"
                  className="flex h-14 w-full cursor-not-allowed items-center justify-center rounded-full bg-navy/35 text-base font-semibold text-frost"
                >
                  {checkout.courseClosed ? "Not taking new students" : free ? "Get it free · Available soon" : "Buy now · Available soon"}
                </button>
                <p id="buy-note" className="mt-3 text-center text-sm text-slate-ink">
                  {checkout.courseClosed
                    ? `${store.name} isn’t taking new students right now. Already have this course? Your link still works.`
                    : `${store.name} is getting ready to sell this. Save this page or share it, and come back to it.`}
                </p>
              </>
            )}
            {kind !== "digital" && (
              <p className="mt-4 border-t border-ice pt-4 text-sm leading-relaxed text-slate-ink">
                {kind === "service"
                  ? `This is a service by ${store.name}. You pay first, then you’ll see how to reach them and what happens next.`
                  : `This is an online course by ${store.name}. It opens on any phone or laptop, and you can take it at your own pace.`}
              </p>
            )}
            <div className="mt-4 flex justify-center">
              <ShareButton title={product.title} url={productUrl(store.slug, product.slug)} />
            </div>
          </div>

          {kind === "digital" && fileCount > 0 && (
            <dl className="mt-6 grid grid-cols-3 divide-x divide-ice rounded-3xl border border-ice bg-frost/60 text-center">
              <div className="p-4">
                <dt className="text-sm text-slate-ink">Files</dt>
                <dd className="font-display mt-1 text-2xl font-medium">{fileCount}</dd>
              </div>
              <div className="p-4">
                <dt className="text-sm text-slate-ink">Format</dt>
                <dd className="mt-1.5 text-base font-semibold">{kinds.slice(0, 3).join(", ")}{kinds.length > 3 ? "…" : ""}</dd>
              </div>
              <div className="p-4">
                <dt className="text-sm text-slate-ink">Size</dt>
                <dd className="mt-1.5 text-base font-semibold">{formatBytes(totalBytes)}</dd>
              </div>
            </dl>
          )}

          {product.description && (
            <section className="mt-8">
              <h2 className="font-semibold">About this {noun}</h2>
              <div className="mt-3 whitespace-pre-line text-[1.05rem] leading-relaxed text-navy/90">{product.description}</div>
            </section>
          )}

          {kind === "course" && lessons.length > 0 && (
            <section className="mt-8">
              <h2 className="font-semibold">What you&apos;ll learn</h2>
              <p className="mt-1 text-sm text-slate-ink">
                {[`${lessons.length} ${lessons.length === 1 ? "lesson" : "lessons"}`, videos && `${videos} with video`, fileCount && `${fileCount} ${fileCount === 1 ? "file" : "files"} to download`].filter(Boolean).join(" · ")}
              </p>
              <Curriculum lessons={lessons} path={productPath(store.slug, product.slug)} />
            </section>
          )}

          <p className="mt-8 text-sm text-slate-ink">
            <Link href={`${productPath(store.slug, product.slug)}/report`} className="underline-offset-2 hover:text-navy hover:underline">
              Report this {noun}
            </Link>
          </p>
        </div>
      </article>

      {moreFromStore.length > 0 && (
        <section className="mt-16 sm:mt-20">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-display text-3xl font-medium">More from {store.name}</h2>
            <Link href={storePath(store.slug)} className="shrink-0 text-sm font-semibold text-harbour hover:text-navy">
              See all →
            </Link>
          </div>
          <ul className="mt-6 grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-4">
            {moreFromStore.map((item) => (
              <li key={item.id}>
                <ProductCard storeSlug={store.slug} product={item} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** The lesson titles. Free previews can be opened straight away. */
function Curriculum({ lessons, path }: { lessons: PublicProductDetail["contents"]["lessons"]; path: string }) {
  return (
    <ol className="mt-4 divide-y divide-ice rounded-3xl border border-ice bg-frost/60 px-5 py-1">
      {lessons.map((l, i) => (
        <li key={l.id} className="py-3">
          {l.chapter && l.chapter !== lessons[i - 1]?.chapter && <p className="pb-1.5 text-sm font-semibold text-harbour">{l.chapter}</p>}
          <p className="flex items-center gap-2">
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{l.title}</span>
            {l.hasVideo && <PlayIcon width={14} height={14} role="img" aria-label="Has a video" className="shrink-0 text-slate-ink" />}
            {l.freePreview && <Link href={`${path}/lessons/${l.id}`} aria-label={`Try ${l.title} free`} className="shrink-0 text-sm font-semibold text-brand hover:text-brand-dark">Try it free</Link>}
          </p>
        </li>
      ))}
    </ol>
  );
}

function ProductSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-8 pt-14 lg:grid-cols-2 lg:gap-14">
      <div className="aspect-square animate-pulse rounded-[2rem] bg-frost/50" />
      <div className="space-y-4">
        <div className="h-12 w-4/5 animate-pulse rounded-xl bg-frost/50" />
        <div className="h-10 w-40 animate-pulse rounded-xl bg-frost/50" />
        <div className="h-40 animate-pulse rounded-3xl bg-frost/50" />
      </div>
    </div>
  );
}
