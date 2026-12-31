import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LessonPage } from "@/components/academy/lesson-page";
import { PageFiles } from "@/components/academy/page-files";
import { StorefrontShell } from "@/components/storefront/parts";
import { apiFetch } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getLearnLesson, learnLessonPath, learnPath } from "@/lib/learn";

export const metadata: Metadata = { title: "Course page", robots: { index: false } };

type Props = PageProps<"/learn/[course]/[page]">;

export default function LearnPagePage({ params }: Props) {
  return (
    <StorefrontShell>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-frost/70" />}>
        <Page params={params} />
      </Suspense>
    </StorefrontShell>
  );
}

async function finish(course: string, page: string, next: string | null) {
  "use server";
  await getCurrentUser();
  await apiFetch(`/learn/${encodeURIComponent(course)}/lessons/${encodeURIComponent(page)}/done`, { method: "PUT", body: JSON.stringify({ done: true }) });
  const home = learnPath(encodeURIComponent(course));
  redirect(next?.startsWith(`${home}/`) ? next : home);
}

async function Page({ params }: Pick<Props, "params">) {
  await getCurrentUser();
  const { course: id, page: pageId } = await params;
  const data = await getLearnLesson(id, pageId);
  if (!data) notFound();
  if (data === "locked") redirect(learnPath(encodeURIComponent(id))); // which says how to get in
  const { product, lesson, lessons, token } = data;
  if (token) redirect(`/download/${token}/lessons/${lesson.id}`);
  return (
    <div className="pt-2 text-ink">
      <LessonPage
        noun="Page"
        courseTitle={product.title}
        crumb={<Link href={learnPath(product.id)} className="font-semibold text-accent">← {product.title}</Link>}
        lesson={lesson}
        lessons={lessons.map((l) => ({ ...l, key: l.id, href: learnLessonPath(product.id, l.id) }))}
        current={lesson.id}
        files={<PageFiles files={lesson.files} title="Files on this page" href={(f) => `${learnPath(product.id)}/files/${f.id}`} />}
        finish={(next) => finish.bind(null, product.id, lesson.id, next)}
      />
    </div>
  );
}
