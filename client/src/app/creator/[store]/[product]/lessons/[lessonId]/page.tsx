import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonContent } from "@/components/academy/lesson-page";
import { StorefrontShell } from "@/components/storefront/parts";
import { formatNaira } from "@/lib/money";
import { productPath } from "@/lib/site";
import { getPreviewLesson } from "@/lib/storefront";

type Props = PageProps<"/creator/[store]/[product]/lessons/[lessonId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { store, product, lessonId } = await params;
  const data = await getPreviewLesson(store, product, lessonId);
  if (!data) notFound();
  return { title: { absolute: `${data.lesson.title} · ${data.product.title}` }, description: `A free lesson from ${data.product.title} by ${data.store.name}.` };
}

/** A lesson people can try before they buy the course */
export default function PreviewLessonPage({ params }: Props) {
  return (
    <StorefrontShell>
      <Suspense fallback={<div className="mt-10 h-96 animate-pulse rounded-3xl bg-frost/70" />}>
        <Preview params={params} />
      </Suspense>
    </StorefrontShell>
  );
}

async function Preview({ params }: Pick<Props, "params">) {
  const { store, product, lessonId } = await params;
  const data = await getPreviewLesson(store, product, lessonId);
  if (!data) notFound();
  const path = productPath(data.store.slug, data.product.slug);
  return (
    <article className="mx-auto max-w-3xl space-y-7 pt-6 text-ink sm:pt-8">
      <header>
        <p className="text-sm"><Link href={path} className="font-semibold text-accent">← {data.product.title}</Link></p>
        <p className="mt-5 text-sm font-semibold text-dust">Free lesson</p>
        <h1 className="font-display mt-1 text-[2.2rem] font-medium leading-[1.08] tracking-tight [overflow-wrap:anywhere] sm:text-[2.8rem]">{data.lesson.title}</h1>
      </header>
      <LessonContent lesson={data.lesson} />
      <footer className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-ice bg-frost p-5 sm:p-6">
        <p>
          <span className="block font-semibold">{data.product.title}</span>
          <span className="text-sm text-slate-ink">{data.product.price === 0 ? "Every lesson is free" : `${formatNaira(data.product.price)} for every lesson`}, by {data.store.name}</span>
        </p>
        <Link href={path} className="inline-flex h-12 items-center rounded-full bg-brand px-6 font-semibold text-white hover:bg-brand-dark">See the course</Link>
      </footer>
    </article>
  );
}
