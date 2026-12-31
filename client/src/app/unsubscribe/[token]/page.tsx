import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import type { Choices } from "@/components/community/email-choices";
import { Logo } from "@/components/marketing/logo";
import { apiRaw } from "@/lib/api";
import { brand } from "@/lib/brand";
import { card } from "@/lib/looks";
import { ChoicesForm } from "./choices-form";

export const metadata: Metadata = { title: "Email settings", robots: { index: false }, referrer: "no-referrer" };

export default function UnsubscribePage({ params }: PageProps<"/unsubscribe/[token]">) {
  return (
    <div className="console flex min-h-full flex-1 flex-col items-center bg-cream px-4 py-10 text-ink">
      <Link href="/" aria-label={brand.name}><Logo /></Link>
      <main className={`${card} mt-8 w-full max-w-md p-6 sm:p-8`}><Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-sand/50" />}><Emails params={params} /></Suspense></main>
    </div>
  );
}

async function Emails({ params }: Pick<PageProps<"/unsubscribe/[token]">, "params">) {
  const { token } = await params;
  const res = await apiRaw(`/unsubscribe/${encodeURIComponent(token)}`);
  if (res.status === 404) return <><h1 className="text-xl font-semibold">This link doesn’t work</h1><p className="mt-2 text-dust">Copy the whole link from the bottom of the email, or change your emails in the community’s settings.</p></>;
  if (!res.ok) throw new Error(`Couldn't load email choices (${res.status})`);
  const { community, choices } = (await res.json()) as { community: string; choices: Choices };
  return <><h1 className="text-xl font-semibold">Emails from {community}</h1><ChoicesForm token={token} choices={choices} /></>;
}
