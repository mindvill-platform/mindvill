import { Suspense } from "react";
import Link from "next/link";
import { signOut } from "@/app/(auth)/actions";
import { getCurrentUser } from "@/lib/auth";
import { getMyStore, getProfile, getProPlan, initials } from "@/lib/data";
import { Find, FindButton } from "@/components/dashboard/find";
import { ProCard } from "@/components/dashboard/pro-card";
import { StoreMenu } from "@/components/dashboard/store-menu";
import { AcademyNav, ActiveSidebarNav, ActiveTabBar, SidebarNav, TabBar } from "@/components/dashboard/nav";
import { DotsIcon, DownloadIcon, EyeIcon, LogoutIcon, StarIcon, StoreIcon } from "@/components/dashboard/icons";
import { Logo } from "@/components/marketing/logo";
import { storePath } from "@/lib/site";
import { HoldBanner } from "@/components/dashboard/hold-banner";
import { ProBanner } from "@/components/dashboard/pro-banner";
import { TermsGate } from "@/components/legal/terms-gate";

function Wordmark() {
  return (
    <Link href="/dashboard" className="inline-flex rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand">
      <Logo />
    </Link>
  );
}

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="console flex min-h-full flex-1 bg-cream text-ink">
      <Find />
      {/* Laptop: slim sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-4 overflow-y-auto border-r border-sand px-3 pb-4 pt-5 lg:flex">
        <div className="px-2">
          <Wordmark />
        </div>
        <Suspense fallback={<div className="h-14 animate-pulse rounded-xl bg-sand/60" />}>
          <Account />
        </Suspense>
        <nav aria-label="Dashboard">
          <FindButton />
          <hr className="my-3 border-sand" />
          {/* The active link depends on the URL, which isn't known while prerendering dynamic routes */}
          <Suspense fallback={<SidebarNav />}>
            <ActiveSidebarNav />
          </Suspense>
          <Suspense fallback={null}>
            <AcademyLink />
          </Suspense>
        </nav>
        <div className="mt-auto">
          <Suspense fallback={null}>
            <ProOffer />
          </Suspense>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phone: top bar */}
        <header className="flex h-16 items-center justify-between px-5 lg:hidden">
          <Wordmark />
          <div className="flex items-center gap-2">
            <FindButton compact />
            <Suspense fallback={<span className="h-9 w-9 rounded-full bg-sand/70" />}>
              <AvatarLink />
            </Suspense>
          </div>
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
  return pro?.academy && (pro.active || pro.open) ? <div className="mt-0.5"><AcademyNav /></div> : null;
}

async function ProOffer() {
  await getCurrentUser();
  const pro = await getProPlan();
  return pro && !pro.active ? <ProCard open={pro.open} /> : null;
}

async function Account() {
  await getCurrentUser();
  const [profile, store, pro] = await Promise.all([getProfile(), getMyStore(), getProPlan()]).catch(() => [null, null, null] as const);
  const item = "flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-ink/85 hover:bg-sand/60 hover:text-ink";
  const person = profile?.fullName || profile?.email || "Your account";
  return (
    <StoreMenu
      label={
        <>
          {store?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={store.logoUrl} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" />
          ) : (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-forest text-sm font-bold text-white">
              {store ? store.name.trim().charAt(0).toUpperCase() : profile ? initials(profile.fullName, profile.email) : "··"}
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold leading-tight">{store?.name ?? person}</span>
            <span className="block truncate text-xs text-dust">{store ? person : "No store yet"}</span>
          </span>
        </>
      }
    >
      {store && <a href={storePath(store.slug)} target="_blank" rel="noreferrer" className={item}><EyeIcon width={16} height={16} /> See my store</a>}
      <Link href="/library" className={item}><DownloadIcon width={16} height={16} /> My purchases</Link>
      {pro && (
        <Link href="/dashboard/pro" className={item}>
          <StarIcon width={16} height={16} />
          {pro.active ? "Your Pro plan" : pro.open ? "Go Pro" : "Pro"}
          {!pro.active && !pro.open && <span className="ml-auto rounded-md bg-accent/10 px-1.5 py-0.5 text-xs font-semibold text-accent">Coming soon</span>}
        </Link>
      )}
      {profile?.role === "admin" && <Link href="/admin" className={item}><StoreIcon width={16} height={16} /> Admin panel</Link>}
      <Link href="/dashboard/more" className={item}><DotsIcon width={16} height={16} /> More settings</Link>
      <hr className="my-1.5 border-sand" />
      <form action={signOut}>
        <button type="submit" className={item}><LogoutIcon width={17} height={17} /> Log out</button>
      </form>
    </StoreMenu>
  );
}

async function AvatarLink() {
  await getCurrentUser();
  const [profile, store] = await Promise.all([getProfile(), getMyStore()]).catch(() => [null, null] as const);
  return (
    <Link
      href="/dashboard/more"
      aria-label="Account and settings"
      className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-forest text-xs font-semibold text-white"
    >
      {store?.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={store.logoUrl} alt="" className="h-full w-full object-cover" />
      ) : profile ? initials(profile.fullName, profile.email) : "··"}
    </Link>
  );
}
