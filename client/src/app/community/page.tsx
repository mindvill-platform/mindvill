import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Banner } from "@/components/community/front-door";
import { Logo } from "@/components/marketing/logo";
import { PageWorking } from "@/components/ui/working";
import { getCurrentUser } from "@/lib/auth";
import { brand } from "@/lib/brand";
import { getMyCommunities } from "@/lib/community";
import { secondary } from "@/lib/looks";

export const metadata: Metadata = { title: "Your communities", robots: { index: false } };

export default function CommunitiesPage() {
  return (
    <div className="console flex min-h-full flex-1 flex-col bg-cream text-ink">
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 sm:px-6"><Link href="/dashboard" aria-label={brand.name}><Logo /></Link><Link href="/library" className="text-sm font-semibold text-accent">My purchases</Link></header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-4 sm:px-6">
        <h1 className="font-headline text-4xl leading-none sm:text-5xl">Your communities</h1>
        <Suspense fallback={<PageWorking className="h-72" />}><List /></Suspense>
      </main>
    </div>
  );
}

async function List() {
  const user = await getCurrentUser();
  const communities = await getMyCommunities();
  if (!communities.length) {
    return (
      <div className="mt-7 rounded-3xl border border-dashed border-sand p-8 text-center sm:p-12">
        <h2 className="text-xl font-semibold">You’re not in a community yet</h2>
        <p className="mx-auto mt-2 max-w-md text-dust">When you buy something that comes with a community, or a creator invites {user.email}, it shows here. You can also open a community link someone shared with you.</p>
        <Link href="/dashboard/community" className={`${secondary} mt-6`}>Start your own</Link>
      </div>
    );
  }
  return (
    <ul className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {communities.map((c) => (
        <li key={c.slug} className="flex">
          <Link href={`/community/${c.slug}`} className="flex w-full flex-col overflow-hidden rounded-2xl border border-sand bg-paper hover:border-accent/50">
            <Banner url={c.coverUrl} name={c.name} className="aspect-[16/7]" />
            <span className="flex flex-1 flex-col p-5">
              <span className="text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{c.name}</span>
              <span className="mt-0.5 text-sm text-dust">by {c.storeName}</span>
              <span className="mt-auto pt-4 text-sm font-semibold text-accent">{c.state === "expired" ? "Your time here has ended" : c.unread > 0 ? `${c.unread} new` : c.role === "owner" ? "You run this one" : "Open"}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
