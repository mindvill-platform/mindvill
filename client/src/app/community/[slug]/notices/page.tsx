import type { Metadata } from "next";
import Link from "next/link";
import { Notices } from "@/components/community/notices";
import { apiFetch } from "@/lib/api";
import { getInside, roomApi, type Notice } from "@/lib/community";

export const metadata: Metadata = { title: "Notifications", robots: { index: false } };

export default async function NoticesPage({ params }: PageProps<"/community/[slug]/notices">) {
  const { slug } = await params;
  if (!(await getInside(slug))) return null;
  const { notices } = await apiFetch<{ notices: Notice[] }>(roomApi(slug, "/notices"));
  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-end justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Notifications</h1>
        <Link href={`/community/${slug}/settings`} className="text-sm font-semibold text-accent">Email settings</Link>
      </div>
      <Notices slug={slug} notices={notices} />
    </div>
  );
}
