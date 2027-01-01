import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LessonPage } from "@/components/academy/lesson-page";
import { PageFiles } from "@/components/academy/page-files";
import { StorefrontShell } from "@/components/storefront/parts";
import { finishDeliveredLesson, getDeliveredLesson } from "@/lib/delivery";

// Private to the student, like the page their link opens
export const metadata: Metadata = { title: "Lesson", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Props = PageProps<"/download/[token]/lessons/[lessonId]">;

export default function StudentLessonPage({ params }: Props) {
  return (
    <StorefrontShell>
      <Suspense fallback={<div className="mt-10 h-96 animate-pulse rounded-3xl bg-frost/70" />}>
        <Lesson params={params} />
      </Suspense>
    </StorefrontShell>
  );
}

const coursePath = (token: string) => `/download/${encodeURIComponent(token)}`;

/** The private link is what lets them in, so it's checked again by the API here. */
async function finish(token: string, lessonId: string, next: string | null) {
  "use server";
  await finishDeliveredLesson(token, lessonId);
  const home = coursePath(token);
  redirect(next?.startsWith(`${home}/`) ? next : home);
}

async function Lesson({ params }: Pick<Props, "params">) {
  const { token, lessonId } = await params;
  const data = await getDeliveredLesson(token, lessonId);
  if (!data) notFound();
  const { product, lesson, lessons } = data;
  return (
    <div className="pt-6 text-ink sm:pt-8">
      <LessonPage
        noun="Page"
        courseTitle={product.title}
        crumb={<Link href={coursePath(token)} className="font-semibold text-accent">← {product.title}</Link>}
        lesson={lesson}
        lessons={lessons.map((l) => ({ ...l, key: l.id, href: `${coursePath(token)}/lessons/${l.id}` }))}
        current={lesson.id}
        files={<PageFiles files={lesson.files} title="Files on this page" href={(f) => `${coursePath(token)}/files/${f.id}`} />}
        finish={(next) => finish.bind(null, token, lesson.id, next)}
      />
    </div>
  );
}
