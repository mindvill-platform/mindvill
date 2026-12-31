import { PageWorking } from "@/components/ui/working";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { apiFetch, ApiError, type OwnLessonTitle, type ProductDetail, type ProductKind, type Teaching } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { koboToInput } from "@/lib/money";
import { getFeeTerms, getMyStore } from "@/lib/data";
import { productUrl } from "@/lib/site";
import { Alert } from "@/components/ui/alert";
import { ProductForm } from "../product-form";
import { updateProductAction } from "../actions";
import { StatusBadge } from "../status-badge";
import { CourseNotice } from "../course-notice";
import { LessonsPanel } from "./lessons-panel";
import { CoverUploader } from "./cover-uploader";
import { FilesUploader } from "./files-uploader";
import { DeleteProductButton, PublishPanel } from "./publish-panel";
import { brand } from "@/lib/brand";

export const metadata: Metadata = { title: "Edit" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FILES: Record<ProductKind, string> = {
  digital: "What buyers download after paying. Kept private until they buy.",
  service: "Anything clients should have once they’ve paid, such as a form to fill in or a price guide.",
  course: "Things students download, such as a workbook or templates. Videos go in the lessons.",
};
const SAVED: Record<ProductKind, string> = {
  digital: "Saved as a draft. Now upload what buyers get, then publish.",
  service: "Your service is saved as a draft. Add a cover if you have one, then publish.",
  course: "Your course is saved as a draft. Now add the first lesson, then publish.",
};

export default function ProductPage({ params, searchParams }: PageProps<"/dashboard/products/[productId]">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/dashboard/products" className="text-sm text-neutral-500 hover:text-neutral-800">
        ← Products
      </Link>
      <Suspense fallback={<PageWorking className="h-96" />}>
        <ProductEditor params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ProductEditor({ params, searchParams }: PageProps<"/dashboard/products/[productId]">) {
  await getCurrentUser();
  const { productId } = await params;
  if (!UUID.test(productId)) notFound();
  const query = await searchParams;
  const isNew = query.new === "1";
  const fromBuilder = query.from === "builder";

  let product: ProductDetail;
  try {
    ({ product } = await apiFetch<{ product: ProductDetail }>(`/products/${productId}`));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return <Alert>{error instanceof ApiError ? error.message : "We couldn't load this product."}</Alert>;
  }

  const store = product.status === "published" ? await getMyStore().catch(() => null) : null;
  const { kind } = product;
  const digital = kind === "digital";
  const course = kind === "course" ? await apiFetch<{ lessons: OwnLessonTitle[]; teaching: Teaching }>(`/products/${product.id}/lessons`) : null;
  const closed = course !== null && !course.teaching.allowed; // Pro has ended, and so has the grace
  const liveUrl = store ? productUrl(store.slug, product.slug) : null;

  const files = (
    <Card
      title={digital ? "Files" : "Files (optional)"}
      subtitle={FILES[kind]}
    >
      <FilesUploader productId={product.id} files={product.files} maxMb={product.limits.maxFileMb} />
    </Card>
  );

  return (
    <div className="mt-3 space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="min-w-0 truncate font-display text-[2rem] font-medium leading-tight text-ink">{product.title}</h1>
        <StatusBadge status={product.status} blocked={!!product.blockedAt} />
        {liveUrl && (
          <a href={liveUrl} target="_blank" rel="noreferrer" className="ml-auto text-sm font-semibold text-forest hover:underline">
            View on your store ↗
          </a>
        )}
      </div>
      {product.blockedAt && (
        <Alert>
          The {brand.name} team took this product down, so buyers can&apos;t see it and it can&apos;t be published: “{product.blockReason}”.
          People who already bought it keep their access. Questions? Email{" "}
          <a href={`mailto:${brand.supportEmail}`} className="font-semibold underline">
            {brand.supportEmail}
          </a>
          .
        </Alert>
      )}
      {course && <CourseNotice />}
      {fromBuilder && product.status === "draft" && (
        <Alert tone="success">
          It&apos;s in your store as a draft, so buyers can&apos;t see it yet. Open the PDF and read it through, check the price, then publish.
        </Alert>
      )}
      {isNew && product.status === "draft" && (!digital || product.files.length === 0) && !course?.lessons.length && (
        <Alert tone="success">{SAVED[kind]}</Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_17rem]">
        <div className="min-w-0 space-y-6">
          {digital && files}
          {course && (
            <Card title="Lessons">
              <LessonsPanel productId={product.id} lessons={course.lessons} canEdit={course.teaching.allowed} />
            </Card>
          )}
          <Card title="Details">
            <ProductForm
              kind={product.kind}
              action={updateProductAction.bind(null, product.id)}
              initial={{ title: product.title, price: koboToInput(product.price), description: product.description ?? "", nextSteps: product.nextSteps ?? "" }}
              submitLabel="Save changes"
              pendingLabel="Saving…"
              fees={await getFeeTerms()}
            />
          </Card>
          {!digital && !(closed && product.files.length === 0) && files}
        </div>
        <div className="min-w-0 space-y-6">
          <Card title={product.status === "published" ? "Live" : "Publish"}>
            <PublishPanel
              productId={product.id}
              status={product.status}
              problems={closed ? [...product.publishProblems, "Go Pro again"] : product.publishProblems}
              note={closed ? "People can see this, but can’t join until you go Pro again." : undefined}
            />
          </Card>
          <Card title="Cover image">
            <CoverUploader productId={product.id} coverUrl={product.coverImageUrl} />
          </Card>
          <DeleteProductButton productId={product.id} title={product.title} />
        </div>
      </div>
    </div>
  );
}

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-sand bg-paper p-5">
      <h2 className="text-sm font-semibold text-neutral-900">{title}</h2>
      {subtitle && <p className="mt-0.5 text-xs text-neutral-500">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}
