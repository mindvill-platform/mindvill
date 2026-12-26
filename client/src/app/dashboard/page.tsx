import { Suspense, type CSSProperties } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import QRCode from "qrcode";
import { ApiError, type EarningsTotals, type Insights, type PayoutAccount, type ProductSummary } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getEarnings, getInsights, getMyProducts, getMyStore, getPayoutAccount, getProfile } from "@/lib/data";
import { greeting, lagosDate, tipOfTheDay } from "@/lib/lagos";
import { STORE_PAGES_LIVE, siteUrl, storeUrl } from "@/lib/site";
import { Alert } from "@/components/ui/alert";
import { Amount, HideAmountsToggle } from "@/components/dashboard/amounts";
import { ClosableSetup } from "@/components/dashboard/closable-setup";
import { SETUP_CLOSED_COOKIE } from "@/lib/setup-closed";
import { InsightsPanel } from "@/components/dashboard/insights-panel";
import { ArrowIcon } from "@/components/dashboard/icons";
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

  let profile, store, products: ProductSummary[], payout: Awaited<ReturnType<typeof getPayoutAccount>>, earnings: EarningsTotals | null, insights: Insights | null;
  try {
    [profile, store] = await Promise.all([getProfile(), getMyStore()]);
    [products, payout, earnings, insights] = store ? await Promise.all([getMyProducts(), getPayoutAccount(), getEarnings(), getInsights()]) : [[], null, null, null];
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
  const setupOpen = !(store && setupClosed);
  const share = (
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
  );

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

      {/* Still setting up: the steps and the link come first. After that, the sales do. */}
      {setupOpen && (
        <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-7">
            <ClosableSetup storeId={store?.id ?? null} className="animate-rise" style={rise(60)}>
              <SetupSteps steps={buildSteps(store, products, payout)} />
            </ClosableSetup>
          </div>
          <div className="space-y-6 lg:col-span-5 lg:space-y-8">
            {share}
            <Tip now={now} />
          </div>
        </div>
      )}

      {store && (
        <>
          {insights && <Milestone earned={insights.everEarned} />}
          <div className="animate-rise" style={rise(140)}>
            <InsightsPanel initial={insights} />
          </div>
          {/* Two independent columns, so a short card never leaves a hole beside a tall one */}
          <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
            <div className="space-y-6 lg:col-span-7 lg:space-y-8">
              <section aria-label="Your numbers" className="animate-rise rounded-[1.75rem] border border-sand bg-paper" style={rise(180)}>
                <dl className="grid grid-cols-2 divide-x divide-sand">
                  <Earnings totals={earnings} open={payout?.open ?? null} />
                  <Stat label="Live" value={live} note={live === 1 ? "product" : "products"} href="/dashboard/products" />
                  <Stat label="Drafts" value={drafts} note={drafts ? "waiting to publish" : "all clear"} href="/dashboard/products" />
                </dl>
              </section>
              {!setupOpen && <NextUp products={products} payout={payout} />}
            </div>
            <div className="space-y-6 lg:col-span-5 lg:space-y-8">
              {!setupOpen && share}
              {!setupOpen && <Tip now={now} />}
              {setupOpen && <NextUp products={products} payout={null} />}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Tip({ now }: { now: Date }) {
  return (
    <aside className="animate-rise relative overflow-hidden rounded-[1.75rem] bg-accent/10 p-6" style={rise(240)}>
      <p className="relative text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-accent-dark">Today’s tip</p>
      <p className="relative mt-3 text-[1.05rem] leading-relaxed text-ink/90">{tipOfTheDay(now)}</p>
    </aside>
  );
}

const MILESTONES = [10_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 2_500_000, 5_000_000, 10_000_000, 25_000_000, 50_000_000, 100_000_000];

/** How far to the next round number, counting every sale: online and recorded by hand */
function Milestone({ earned }: { earned: number }) {
  const next = MILESTONES.find((m) => m * 100 > earned);
  if (!next) return null;
  const goal = `₦${next.toLocaleString("en-NG")}`;
  return (
    <section aria-label="Next milestone" className="animate-rise rounded-[1.75rem] border border-sand bg-paper p-5 sm:p-6" style={rise(130)}>
      <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-semibold">Next milestone: {goal}</span>
        <span className="text-sm text-dust"><Amount kobo={earned} className="font-semibold text-ink" /> made so far</span>
      </p>
      <div aria-hidden="true" className="mt-3 h-2 rounded-full bg-series/15">
        <div className="h-full rounded-full bg-series" style={{ width: `${Math.max((earned / (next * 100)) * 100, earned ? 2 : 0)}%` }} />
      </div>
    </section>
  );
}

/** Up to three things in the store that are worth fixing. Nothing to fix: no card. The setup steps ask for a bank account themselves, so payout is null while they show. */
function NextUp({ products, payout }: { products: ProductSummary[]; payout: { open: boolean; account: PayoutAccount | null } | null }) {
  const live = products.filter((p) => p.status === "published");
  const drafts = products.filter((p) => p.status === "draft");
  const noCover = live.filter((p) => !p.coverImageUrl);
  const thin = live.filter((p) => (p.description ?? "").trim().length < 80);
  const todo = [
    payout?.open && !payout.account && { href: "/dashboard/payouts#bank", title: "Add your bank account", why: "Customers can’t pay online until you do." },
    drafts[0] && { href: `/dashboard/products/${drafts[0].id}`, title: `Publish “${drafts[0].title}”`, why: drafts.length > 1 ? `You have ${drafts.length} drafts nobody can buy yet.` : "It’s still a draft, so nobody can buy it." },
    noCover[0] && { href: `/dashboard/products/${noCover[0].id}`, title: `Add a cover to “${noCover[0].title}”`, why: "It’s the first thing people see on your store." },
    thin[0] && { href: `/dashboard/products/${thin[0].id}`, title: `Say more about “${thin[0].title}”`, why: "Tell buyers who it’s for and what’s inside." },
  ].filter((t) => !!t).slice(0, 3);
  if (!todo.length) return null;
  return (
    <section aria-labelledby="next-up" className="animate-rise rounded-[1.75rem] border border-sand bg-paper p-5 sm:p-6" style={rise(210)}>
      <h2 id="next-up" className="text-lg font-semibold">Worth doing next</h2>
      <ul className="mt-2 divide-y divide-sand">
        {todo.map((t) => (
          <li key={t.title}>
            <Link href={t.href} className="group flex items-center gap-4 py-3.5">
              <span className="min-w-0 flex-1">
                <span className="block font-medium [overflow-wrap:anywhere] group-hover:underline">{t.title}</span>
                <span className="mt-0.5 block text-sm text-dust">{t.why}</span>
              </span>
              <ArrowIcon width={17} height={17} className="shrink-0 text-dust" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The same figures as the Earnings page: online sales only. On its own row, so a big amount fits on a phone. */
function Earnings({ totals, open }: { totals: EarningsTotals | null; open: boolean | null }) {
  const parts = totals
    ? [
        { kobo: totals.awaitingSettlement, label: "awaiting settlement" },
        { kobo: totals.settled, label: "settled to bank" },
        { kobo: totals.refunded, label: "refunded" },
        { kobo: totals.owedBack, label: "owed back" },
      ].filter((p) => p.kobo > 0)
    : [];
  const failed = !totals;
  const note = failed
    ? "We couldn’t load this. Refresh to try again."
    : open === false
      ? "Online payments open soon"
      : "No online sales yet";
  return (
    <div className="col-span-2 border-b border-e-0 border-sand p-5 sm:p-6">
      <dt className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-dust">Earned online, all time</dt>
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
