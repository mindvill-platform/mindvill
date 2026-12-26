import { Suspense } from "react";
import Link from "next/link";
import { signOut } from "@/app/(auth)/actions";
import { getCurrentUser } from "@/lib/auth";
import { getMyStore, getProfile, getProPlan, initials } from "@/lib/data";
import { AcademyNav, ActiveSidebarNav, ActiveTabBar, SidebarNav, TabBar } from "@/components/dashboard/nav";
import { DotsIcon, DownloadIcon, LogoutIcon, StarIcon, StoreIcon } from "@/components/dashboard/icons";
import { brand } from "@/lib/brand";
import { HoldBanner } from "@/components/dashboard/hold-banner";
import { ProBanner } from "@/components/dashboard/pro-banner";
import { TermsGate } from "@/components/legal/terms-gate";

function Wordmark() {
  return (
    <Link href="/dashboard" className="font-display text-[1.65rem] font-semibold leading-none tracking-tight text-forest">
      {brand.name}<span className="text-accent">.</span>
    </Link>
  );
}

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="themed flex min-h-full flex-1 bg-cream text-ink">
      {/* Laptop: slim sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-sand px-4 pb-5 pt-7 lg:flex">
        <div className="px-3.5">
          <Wordmark />
        </div>
        <nav aria-label="Dashboard" className="mt-9">
          {/* The active link depends on the URL, which isn't known while prerendering dynamic routes */}
          <Suspense fallback={<SidebarNav />}>
            <ActiveSidebarNav />
          </Suspense>
          <Suspense fallback={null}>
            <AcademyLink />
          </Suspense>
        </nav>
        <div className="mt-auto">
          <Suspense fallback={<div className="h-16 animate-pulse rounded-2xl bg-sand/60" />}>
            <AccountCard />
          </Suspense>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phone: top bar */}
        <header className="flex h-16 items-center justify-between px-5 lg:hidden">
          <Wordmark />
          <Suspense fallback={<span className="h-9 w-9 rounded-full bg-sand/70" />}>
            <AvatarLink />
          </Suspense>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-32 pt-2 sm:px-6 lg:px-10 lg:pb-14 lg:pt-10">
          <Suspense fallback={null}>
            <HoldBanner />
          </Suspense>
          <Suspense fallback={null}>
            <ProBanner />
          </Suspense>
          <Suspense fallback={null}>
            <TermsGate />
          </Suspense>
          {children}
        </main>
      </div>

      {/* Phone: bottom tabs, like a banking app */}
      <nav
        aria-label="Dashboard"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-sand bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <Suspense fallback={<TabBar />}>
          <ActiveTabBar />
        </Suspense>
      </nav>
    </div>
  );
}

async function AcademyLink() {
  await getCurrentUser();
  const pro = await getProPlan();
  return pro?.academy && (pro.active || pro.open) ? <div className="mt-1"><AcademyNav /></div> : null;
}

async function AccountCard() {
  await getCurrentUser();
  const [profile, store, pro] = await Promise.all([getProfile(), getMyStore(), getProPlan()]).catch(() => [null, null, null] as const);
  return (
    <div className="rounded-2xl border border-sand bg-paper p-3">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-forest text-sm font-semibold text-cream">
          {profile ? initials(profile.fullName, profile.email) : "··"}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{profile?.fullName || profile?.email || "Your account"}</p>
          <p className="truncate text-xs text-dust">{store?.name ?? "No store yet"}</p>
        </div>
      </div>
      <Link
        href="/library"
        className="mt-2 flex h-9 w-full items-center gap-2 rounded-xl px-2 text-sm font-medium text-dust transition-colors hover:bg-sand/60 hover:text-ink"
      >
        <DownloadIcon width={16} height={16} />
        My purchases
      </Link>
      {pro && (
        <Link
          href="/dashboard/pro"
          className="flex h-9 w-full items-center gap-2 rounded-xl px-2 text-sm font-medium text-dust transition-colors hover:bg-sand/60 hover:text-ink"
        >
          <StarIcon width={16} height={16} />
          {pro.active ? "Your Pro plan" : pro.open ? "Go Pro" : "Pro"}
          {!pro.active && !pro.open && <span className="ml-auto rounded-full bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent">Coming soon</span>}
        </Link>
      )}
      {profile?.role === "admin" && (
        <Link
          href="/admin"
          className="flex h-9 w-full items-center gap-2 rounded-xl px-2 text-sm font-medium text-dust transition-colors hover:bg-sand/60 hover:text-ink"
        >
          <StoreIcon width={16} height={16} />
          Admin panel
        </Link>
      )}
      <Link
        href="/dashboard/more"
        className="flex h-9 w-full items-center gap-2 rounded-xl px-2 text-sm font-medium text-dust transition-colors hover:bg-sand/60 hover:text-ink"
      >
        <DotsIcon width={16} height={16} />
        More settings
      </Link>
      <form action={signOut}>
        <button
          type="submit"
          className="flex h-9 w-full items-center gap-2 rounded-xl px-2 text-sm font-medium text-dust transition-colors hover:bg-sand/60 hover:text-ink"
        >
          <LogoutIcon width={17} height={17} />
          Log out
        </button>
      </form>
    </div>
  );
}

async function AvatarLink() {
  await getCurrentUser();
  const profile = await getProfile().catch(() => null);
  return (
    <Link
      href="/dashboard/more"
      aria-label="Account and settings"
      className="flex h-9 w-9 items-center justify-center rounded-full bg-forest text-xs font-semibold text-cream"
    >
      {profile ? initials(profile.fullName, profile.email) : "··"}
    </Link>
  );
}
