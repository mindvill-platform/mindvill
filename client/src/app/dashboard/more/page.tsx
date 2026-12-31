import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { LegalLinks } from "@/components/legal/legal-links";
import { signOut } from "@/app/(auth)/actions";
import { getCurrentUser } from "@/lib/auth";
import { Appearance } from "@/components/dashboard/appearance";
import { brand } from "@/lib/brand";
import { getMyStore, getProfile, getProPlan, initials } from "@/lib/data";
import { ArrowIcon, BookIcon, ChatIcon, DownloadIcon, LogoutIcon, PeopleIcon, PlayIcon, SparkIcon, StarIcon, StoreIcon, UploadIcon } from "@/components/dashboard/icons";

export const metadata: Metadata = { title: "More" };

export default function MorePage() {
  return (
    <div className="space-y-6">
      <h1 className="font-display text-[2.4rem] font-medium leading-none tracking-tight">More</h1>
      <Suspense fallback={<div className="h-24 animate-pulse rounded-2xl bg-sand/70" />}>
        <Account />
      </Suspense>
      <ul className="overflow-hidden rounded-2xl border border-sand bg-paper">
        <Suspense fallback={null}>
          <ProLink />
        </Suspense>
        <li className="border-b border-sand">
          <Link href="/dashboard/courses" className="flex items-center gap-4 px-5 py-4 hover:bg-sand/40">
            <PlayIcon className="text-forest" />
            <span className="flex-1 font-medium">Courses</span>
            <ArrowIcon width={17} height={17} className="text-dust" />
          </Link>
        </li>
        <li className="border-b border-sand">
          <Link href="/dashboard/community" className="flex items-center gap-4 px-5 py-4 hover:bg-sand/40">
            <PeopleIcon className="text-forest" />
            <span className="flex-1 font-medium">Community</span>
            <ArrowIcon width={17} height={17} className="text-dust" />
          </Link>
        </li>
        <li className="border-b border-sand">
          <Link href="/dashboard/builder" className="flex items-center gap-4 px-5 py-4 hover:bg-sand/40">
            <SparkIcon className="text-forest" />
            <span className="flex-1 font-medium">{brand.ai}</span>
            <ArrowIcon width={17} height={17} className="text-dust" />
          </Link>
        </li>
        <li>
          <Link href="/dashboard/store" className="flex items-center gap-4 px-5 py-4 hover:bg-sand/40">
            <StoreIcon className="text-forest" />
            <span className="flex-1 font-medium">Store settings</span>
            <ArrowIcon width={17} height={17} className="text-dust" />
          </Link>
        </li>
        <li className="border-t border-sand">
          <Link href="/dashboard/import" className="flex items-center gap-4 px-5 py-4 hover:bg-sand/40">
            <UploadIcon className="text-forest" />
            <span className="flex-1 font-medium">Import from another platform</span>
            <ArrowIcon width={17} height={17} className="text-dust" />
          </Link>
        </li>
        <li className="border-t border-sand">
          <Link href="/dashboard/support" className="flex items-center gap-4 px-5 py-4 hover:bg-sand/40">
            <ChatIcon className="text-forest" />
            <span className="flex-1 font-medium">Support</span>
            <ArrowIcon width={17} height={17} className="text-dust" />
          </Link>
        </li>
        <li className="border-t border-sand">
          <Appearance />
        </li>
        <li className="border-t border-sand">
          <Link href="/community" className="flex items-center gap-4 px-5 py-4 hover:bg-sand/40">
            <PeopleIcon className="text-forest" />
            <span className="flex-1 font-medium">Communities I’m in</span>
            <ArrowIcon width={17} height={17} className="text-dust" />
          </Link>
        </li>
        <li className="border-t border-sand">
          <Link href="/library" className="flex items-center gap-4 px-5 py-4 hover:bg-sand/40">
            <DownloadIcon className="text-forest" />
            <span className="flex-1 font-medium">My purchases</span>
            <ArrowIcon width={17} height={17} className="text-dust" />
          </Link>
        </li>
        <li className="border-t border-sand">
          <form action={signOut}>
            <button type="submit" className="flex w-full items-center gap-4 px-5 py-4 text-left font-medium text-clay hover:bg-sand/40">
              <LogoutIcon />
              Log out
            </button>
          </form>
        </li>
      </ul>
      <LegalLinks className="justify-center px-2 text-sm text-dust" linkClass="hover:text-ink" />
    </div>
  );
}

/** Before Pro is on sale, it opens a page saying what's coming */
async function ProLink() {
  await getCurrentUser();
  const pro = await getProPlan();
  if (!pro) return null;
  return (
    <>
    {pro.academy && (
      <li className="border-b border-sand">
        <Link href="/dashboard/academy" className="flex items-center gap-4 px-5 py-4 hover:bg-sand/40">
          <BookIcon className="text-forest" />
          <span className="flex-1 font-medium">Academy</span>
          <ArrowIcon width={17} height={17} className="text-dust" />
        </Link>
      </li>
    )}
    <li className="border-b border-sand">
      <Link href="/dashboard/pro" className="flex items-center gap-4 px-5 py-4 hover:bg-sand/40">
        <StarIcon className="text-accent" />
        <span className="flex-1 font-medium">{pro.active ? "Your Pro plan" : pro.open ? "Go Pro" : `${brand.name} Pro`}</span>
        {!pro.active && !pro.open && <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent">Coming soon</span>}
        <ArrowIcon width={17} height={17} className="text-dust" />
      </Link>
    </li>
    </>
  );
}

async function Account() {
  await getCurrentUser();
  const [profile, store] = await Promise.all([getProfile(), getMyStore()]);
  return (
    <section className="flex items-center gap-4 rounded-2xl border border-cream/10 bg-forest p-5 text-cream">
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent text-lg font-semibold text-white">
        {initials(profile.fullName, profile.email)}
      </span>
      <div className="min-w-0">
        <p className="truncate text-lg font-semibold">{profile.fullName || "Your account"}</p>
        <p className="truncate text-sm text-cream/70">{profile.email}</p>
        <p className="mt-1 text-xs text-cream/55">{store ? store.name : "No store yet"}</p>
        {profile.role === "admin" && (
          <Link href="/admin" className="mt-2 inline-flex text-sm font-semibold text-accent-light hover:text-cream">
            Open admin panel →
          </Link>
        )}
      </div>
    </section>
  );
}
