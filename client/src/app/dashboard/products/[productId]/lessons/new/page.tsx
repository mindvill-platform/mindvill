import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageWorking } from "@/components/ui/working";
import { apiFetch, ApiError, type ProductDetail } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getTeaching } from "@/lib/data";
import { CourseNotice } from "../../../course-notice";
import { LessonEditor } from "../lesson-editor";

export const metadata: Metadata = { title: "New lesson" };

export default function NewLessonPage({ params }: PageProps<"/dashboard/products/[productId]/lessons/new">) {
  return (
    <Suspense fallback={<PageWorking className="h-96" />}>
      <NewLesson params={params} />
    </Suspense>
  );
}

async function NewLesson({ params }: Pick<PageProps<"/dashboard/products/[productId]/lessons/new">, "params">) {
  await getCurrentUser();
  const { productId } = await params;
  const back = `/dashboard/products/${productId}`;
  const [product, teaching] = await Promise.all([
    apiFetch<{ product: ProductDetail }>(`/products/${encodeURIComponent(productId)}`).then(
      (r) => r.product,
      (error) => {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      },
    ),
    getTeaching(),
  ]);
  if (product?.kind !== "course") notFound();
  if (!teaching.allowed) redirect(back);
  return (
    <div className="space-y-6">
      <div>
        <Link href={back} className="text-sm text-neutral-500 hover:text-neutral-800">← {product.title}</Link>
        <h1 className="font-display mt-3 text-[2rem] font-medium leading-tight">New lesson</h1>
      </div>
      <CourseNotice />
      <LessonEditor productId={product.id} lesson={null} />
    </div>
  );
}
