import { Suspense, type CSSProperties } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import QRCode from "qrcode";
import { ApiError, type EarningsTotals, type ProductSummary } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getEarnings, getMyProducts, getMyStore, getPayoutAccount, getProfile } from "@/lib/data";
import { greeting, lagosDate, tipOfTheDay } from "@/lib/lagos";
import { STORE_PAGES_LIVE, siteUrl, storeUrl } from "@/lib/site";
import { Alert } from "@/components/ui/alert";
import { Amount, HideAmountsToggle } from "@/components/dashboard/amounts";
import { ClosableSetup } from "@/components/dashboard/closable-setup";
import { SETUP_CLOSED_COOKIE } from "@/lib/setup-closed";
import { SetupSteps, buildSteps } from "@/components/dashboard/setup-steps";
import { ShareKit } from "@/components/dashboard/share-kit";
import Link from "next/link";

export const metadata: Metadata = { title: "Home" };

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Home searchParams={searchParams} />
    </Suspense>
  );
}

const rise = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });

async function Home({ searchParams }: Pick<PageProps<"/dashboard">, "searchParams">) {
  await getCurrentUser(); // verifies the session; redirects to /login if there is none

  let profile, store, products: ProductSummary[], payout: Awaited<ReturnType<typeof getPayoutAccount>>, earnings: EarningsTotals | null;
  try {
    [profile, store] = await Promise.all([getProfile(), getMyStore()]);
    [products, payout, earnings] = store ? await Promise.all([getMyProducts(), getPayoutAccount(), getEarnings()]) : [[], null, null];
  } catch (error) {
    console.error("[dashboard] Loading the account failed:", error);
    const message =
      error instanceof ApiError && error.code === "api_unreachable"
        ? process.env.NODE_ENV === "development"
          ? "Couldn't reach the API. Is the server running? (cd server && npm run dev)"
          : "We couldn't load your account right now. Please refresh in a moment."
        : error instanceof ApiError
          ? error.message
          : "Something went wrong loading your account.";
    return <Alert>{message}</Alert>;
  }

  const justCreated = (await searchParams).store === "created";
  const setupClosed = store !== null && (await cookies()).get(SETUP_CLOSED_COOKIE)?.value === store.id;
  const now = new Date();
  const firstName = profile.fullName?.trim().split(/\s+/)[0];
  const live = products.filter((p) => p.status === "published").length;
  const drafts = products.filter((p) => p.status === "draft").length;
  const url = store ? storeUrl(store.slug) : null;
  const qrSvg = url
    ? await QRCode.toString(url, { type: "svg", margin: 0, color: { dark: "#0f3a2b", light: "#0000" }, errorCorrectionLevel: "M" })
    : "";

  return (
    <div className="space-y-6 lg:space-y-8">
      <header className="animate-rise flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <p className="text-sm text-dust">{lagosDate(now)}</p>
          <h1 className="font-display mt-1 text-[2.4rem] font-medium leading-[1.02] tracking-tight sm:text-[3.25rem]">
            {greeting(now)}, {firstName || "there"}.
          </h1>
        </div>
        <HideAmountsToggle />
      </header>

      {justCreated && store && (
        <p role="status" className="animate-rise flex items-center gap-3 rounded-2xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm">
          <span aria-hidden="true" className="text-lg">🎉</span>
          <span>
            <strong className="font-semibold">Your store is ready.</strong> {store.name} has its link. Next, add the first thing you’ll sell.
          </span>
        </p>
      )}

      {/* Two independent columns, so a short card never leaves a hole beside a tall one */}
      <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="space-y-6 lg:col-span-7 lg:space-y-8">
          {!(store && setupClosed) && (
            <ClosableSetup storeId={store?.id ?? null} className="animate-rise" style={rise(60)}>
              <SetupSteps steps={buildSteps(store, products, payout)} />
            </ClosableSetup>
          )}
          <section aria-label="Your numbers" className="animate-rise rounded-[1.75rem] border border-sand bg-paper" style={rise(180)}>
            <dl className="grid grid-cols-2 divide-x divide-sand">
              <Earnings totals={earnings} hasStore={store !== null} open={payout?.open ?? null} />
              <Stat label="Live" value={live} note={live === 1 ? "product" : "products"} href="/dashboard/products" />
              <Stat label="Drafts" value={drafts} note={drafts ? "waiting to publish" : "all clear"} href="/dashboard/products" />
            </dl>
          </section>
        </div>
        <div className="space-y-6 lg:col-span-5 lg:space-y-8">
          <div className="animate-rise" style={rise(120)}>
            {store && url ? (
              <ShareKit storeName={store.name} url={url} qrSvg={qrSvg} live={STORE_PAGES_LIVE} />
            ) : (
              <section className="flex h-full flex-col justify-center rounded-[1.75rem] border border-dashed border-sand bg-paper/60 p-7">
                <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-dust">Your store link</p>
                <p className="font-display mt-3 text-2xl font-medium leading-tight [overflow-wrap:anywhere]">{new URL(siteUrl()).host}/creator/<span className="text-dust">your-store</span></p>
                <p className="mt-2 text-sm text-dust">Create your store to claim a link. Short links are easier to say out loud and type into a bio.</p>
              </section>
            )}
          </div>
          <aside className="animate-rise relative overflow-hidden rounded-[1.75rem] bg-accent/10 p-6" style={rise(240)}>
            <p className="relative text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-accent-dark">Today’s tip</p>
            <p className="relative mt-3 text-[1.05rem] leading-relaxed text-ink/90">{tipOfTheDay(now)}</p>
          </aside>
        </div>
      </div>
    </div>
  );
}

/** The same figures as the Earnings page. On its own row, so a big amount fits on a phone. */
function Earnings({ totals, hasStore, open }: { totals: EarningsTotals | null; hasStore: boolean; open: boolean | null }) {
  const parts = totals
    ? [
        { kobo: totals.awaitingSettlement, label: "awaiting settlement" },
        { kobo: totals.settled, label: "settled to bank" },
        { kobo: totals.refunded, label: "refunded" },
        { kobo: totals.owedBack, label: "owed back" },
      ].filter((p) => p.kobo > 0)
    : [];
  const failed = hasStore && !totals;
  const note = !hasStore
    ? "Create your store to start earning"
    : failed
      ? "We couldn’t load this. Refresh to try again."
      : open === false
        ? "Online payments open soon"
        : "No online sales yet";
  return (
    <div className="col-span-2 border-b border-e-0 border-sand p-5 sm:p-6">
      <dt className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-dust">Total earned</dt>
      <dd className="font-display mt-2 text-[2.2rem] font-medium leading-none sm:text-[2.6rem]">
        <Link href="/dashboard/payouts" className="hover:text-forest">
          {failed ? <span aria-label="Not available">–</span> : <Amount kobo={totals?.earned ?? 0} />}
        </Link>
      </dd>
      <dd className="mt-2 text-xs text-dust">
        {parts.length ? (
          <span className="flex flex-wrap gap-x-3 gap-y-1">
            {parts.map((p) => (
              <span key={p.label}>
                <Amount kobo={p.kobo} className="font-semibold text-ink" /> {p.label}
              </span>
            ))}
          </span>
        ) : (
          note
        )}
      </dd>
    </div>
  );
}

function Stat({ label, value, note, href }: { label: string; value: number; note: string; href: string }) {
  return (
    <div className="p-5 sm:p-6">
      <dt className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-dust">{label}</dt>
      <dd className="font-display tabular mt-2 text-[1.9rem] font-medium leading-none sm:text-[2.6rem]">
        <Link href={href} className="hover:text-forest">{value}</Link>
      </dd>
      <dd className="mt-2 text-xs text-dust">{note}</dd>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-4 w-40 animate-pulse rounded bg-sand" />
      <div className="h-12 w-80 max-w-full animate-pulse rounded-lg bg-sand" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-96 animate-pulse rounded-[1.75rem] bg-forest/20 lg:col-span-7" />
        <div className="h-96 animate-pulse rounded-[1.75rem] bg-sand/70 lg:col-span-5" />
      </div>
    </div>
  );
}
