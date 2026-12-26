"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { loadInsights } from "@/app/dashboard/insights-action";
import type { InsightRange, InsightSource, Insights } from "@/lib/api";
import { Amount } from "./amounts";
import { BoxIcon, ChevronIcon, RefreshIcon } from "./icons";
import { SalesChart, count, dateLabel } from "./sales-chart";

const RANGES: { value: InsightRange; label: string; before: string }[] = [
  { value: "7d", label: "Last 7 days", before: "the 7 days before" },
  { value: "30d", label: "Last 30 days", before: "the 30 days before" },
  { value: "90d", label: "Last 90 days", before: "the 90 days before" },
  { value: "12m", label: "Last 12 months", before: "the year before" },
];
const SOURCES: { value: InsightSource; label: string }[] = [
  { value: "all", label: "All sales" },
  { value: "online", label: "Paid online" },
  { value: "manual", label: "Recorded by you" },
];
const card = "rounded-[1.75rem] border border-sand bg-paper";
const when = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

/** Sales over a period, and everything that explains them. The two filters apply to all of it. */
export function InsightsPanel({ initial }: { initial: Insights | null }) {
  const [data, setData] = useState(initial);
  const [filter, setFilter] = useState<{ range: InsightRange; source: InsightSource }>({ range: "30d", source: "all" });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(initial === null);
  const latest = useRef(0);

  async function load(next: typeof filter) {
    const call = ++latest.current;
    setFilter(next);
    setBusy(true);
    const got = await loadInsights(next).catch(() => null);
    if (call !== latest.current) return; // a newer choice is on its way
    setBusy(false);
    setFailed(got === null);
    if (got) setData(got);
    else if (data) setFilter({ range: data.range, source: data.source }); // the figures shown are still the old ones
  }

  return (
    <section aria-label="Your sales" className="space-y-4 lg:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display flex-1 text-[1.8rem] font-medium leading-none tracking-tight">Sales</h2>
        <button type="button" onClick={() => load(filter)} disabled={busy} aria-label="Refresh" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-sand bg-paper hover:border-ink/30 sm:order-last">
          <RefreshIcon width={18} height={18} className={busy ? "animate-spin" : ""} />
        </button>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <Pick label="Which sales" value={filter.source} options={SOURCES} onChange={(source) => load({ ...filter, source })} />
          <Pick label="Period" value={filter.range} options={RANGES} onChange={(range) => load({ ...filter, range })} />
        </div>
      </div>
      {failed && <p role="alert" className="rounded-2xl bg-clay/10 px-4 py-3 text-sm text-clay">We couldn’t load your sales. Tap refresh to try again.</p>}
      {data && (
        <div aria-busy={busy} className={`space-y-4 transition-opacity lg:space-y-6 ${busy ? "opacity-50" : ""}`}>
          <Panels data={data} />
        </div>
      )}
    </section>
  );
}

function Pick<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <span className="relative min-w-0">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-10 w-full cursor-pointer appearance-none truncate rounded-full border border-sand bg-paper pl-4 pr-9 text-base font-medium text-ink hover:border-ink/30 focus-visible:outline-2 focus-visible:outline-accent sm:text-sm"
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <ChevronIcon width={17} height={17} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-dust" />
    </span>
  );
}

function Panels({ data }: { data: Insights }) {
  const { current, previous } = data;
  const before = RANGES.find((r) => r.value === data.range)!.before;
  const best = current.points.reduce((a, b) => (b.earned > a.earned ? b : a));
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-12 lg:gap-6">
        <div className={`${card} min-w-0 lg:col-span-8`}>
          <div className="p-5 sm:p-7">
            <p className="text-sm text-dust">You made</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <p className="font-display text-[2.6rem] font-medium leading-none tracking-tight sm:text-[3.2rem]"><Amount kobo={current.earned} /></p>
              <Change now={current.earned} was={previous.earned} before={before} />
            </div>
            {data.everEarned === 0 ? (
              <p className="mt-3 max-w-lg text-sm text-dust">
                Your first sale will show up here. Did someone pay you by bank transfer? <Link href="/dashboard/sales" className="whitespace-nowrap font-semibold text-accent hover:underline">Record it</Link> and send them their file.
              </p>
            ) : current.sales === 0 ? (
              <p className="mt-3 text-sm text-dust">No sales in this period. Share your link again, or look at a longer period.</p>
            ) : (
              <p className="mt-3 text-sm text-dust">
                Best {data.unit}: {dateLabel(best.date, data.unit, true)}, <Amount kobo={best.earned} className="font-semibold text-ink" />
              </p>
            )}
            <div className="mt-6"><SalesChart data={data} /></div>
          </div>
          <dl className="grid grid-cols-2 border-t border-sand sm:grid-cols-4 [&>div]:border-sand [&>div:nth-child(even)]:border-l [&>div:nth-child(n+3)]:border-t sm:[&>div:nth-child(n+2)]:border-l sm:[&>div:nth-child(n+3)]:border-t-0">
            <Tile label="Sales" value={current.sales.toLocaleString("en-NG")} note={current.free ? `and ${count(current.free, "free copy", "free copies")}` : previous.sales ? `${previous.sales.toLocaleString("en-NG")} in ${before}` : "in this period"} />
            <Tile label="Customers" value={current.customers.toLocaleString("en-NG")} note={current.returning ? `${current.returning.toLocaleString("en-NG")} bought before` : current.customers ? "all new to you" : "people who paid"} />
            <Tile label="Average sale" value={<Amount kobo={current.sales ? Math.round(current.earned / current.sales / 100) * 100 : 0} />} note="after fees" />
            <Tile label="Downloads" value={data.downloads.toLocaleString("en-NG")} note="by your customers" />
          </dl>
        </div>
        <ProductEarnings key={`${data.range}-${data.source}`} data={data} />
      </div>
      {/* A store that has never sold doesn't need two more empty boxes */}
      {(data.everEarned > 0 || data.latest.length > 0) && (
        <div className="grid gap-4 lg:grid-cols-12 lg:gap-6">
          <LatestSales data={data} />
          <BusyTimes data={data} />
        </div>
      )}
      <p className="text-xs leading-relaxed text-dust">What you made is your share after fees for sales paid online, and the full amount for bank transfers you recorded. Refunds and imported customers aren’t counted. Days follow Lagos time.</p>
    </>
  );
}

function Change({ now, was, before }: { now: number; was: number; before: string }) {
  if (was === 0) return now === 0 ? null : <p className="text-sm text-dust">up from ₦0 in {before}</p>;
  const percent = Math.round(((now - was) / was) * 100);
  if (percent === 0) return <p className="text-sm text-dust">about the same as {before}</p>;
  const up = percent > 0;
  return (
    <p className="text-sm text-dust">
      <span className={`font-semibold ${up ? "text-leaf" : "text-clay"}`}>{up ? "▲ up" : "▼ down"} {Math.abs(percent).toLocaleString("en-NG")}%</span> on {before}
    </p>
  );
}

function Tile({ label, value, note }: { label: string; value: ReactNode; note: string }) {
  return (
    <div className="p-5 sm:px-6">
      <dt className="text-sm text-dust">{label}</dt>
      <dd className="font-display mt-1.5 text-[1.7rem] font-medium leading-none">{value}</dd>
      <dd className="mt-1.5 text-xs text-dust">{note}</dd>
    </div>
  );
}

const SHORT = 6;

function ProductEarnings({ data }: { data: Insights }) {
  const [all, setAll] = useState(false);
  const list = all ? data.products : data.products.slice(0, SHORT);
  const top = data.products[0]?.earned ?? 0;
  return (
    <section aria-labelledby="product-earnings" className={`${card} flex min-w-0 flex-col p-5 sm:p-6 lg:col-span-4`}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="product-earnings" className="text-lg font-semibold">Product earnings</h3>
        {data.products.length > SHORT && (
          <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="text-sm font-semibold text-accent hover:underline">{all ? "Show less" : "View all"}</button>
        )}
      </div>
      {list.length ? (
        <ol className={`mt-3 space-y-1 ${all ? "max-h-[36rem] overflow-y-auto" : ""}`}>
          {list.map((p) => (
            <li key={p.id}>
              <Link href={`/dashboard/products/${p.id}`} className="-mx-2 flex items-center gap-3 rounded-2xl p-2 hover:bg-sand/40">
                <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-sand/60 text-dust">
                  {p.coverImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.coverImageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                  ) : <BoxIcon />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.title}</span>
                  <span className="mt-1.5 block h-1.5 rounded-full bg-series/15">
                    <span className="block h-full origin-left animate-[fill-x_.7s_ease-out] rounded-full bg-series" style={{ width: `${top ? (p.earned / top) * 100 : 0}%` }} />
                  </span>
                  <span className="mt-1 flex items-baseline justify-between gap-3 text-xs text-dust">
                    <span>{[p.sales || !p.free ? `${p.sales.toLocaleString("en-NG")} sold` : null, p.free ? `${p.free.toLocaleString("en-NG")} free` : null].filter(Boolean).join(", ")}</span>
                    <Amount kobo={p.earned} className="text-sm font-semibold text-ink" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="my-auto py-8 text-center text-sm text-dust">Your best sellers will be listed here, with what each one made.</p>
      )}
    </section>
  );
}

function LatestSales({ data }: { data: Insights }) {
  return (
    <section aria-labelledby="latest-sales" className={`${card} min-w-0 p-5 sm:p-6 lg:col-span-7`}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="latest-sales" className="text-lg font-semibold">Latest sales</h3>
        <Link href="/dashboard/sales" className="text-sm font-semibold text-accent hover:underline">View all</Link>
      </div>
      {data.latest.length ? (
        <ul className="mt-2 divide-y divide-sand">
          {data.latest.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-4 py-3 last:pb-0">
              <div className="min-w-0">
                <p className="truncate font-medium">{o.buyerName || o.buyerEmail}</p>
                <p className="truncate text-sm text-dust">{o.productTitle}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-semibold">{o.free ? "Free copy" : <Amount kobo={o.earned} />}</p>
                <p className="text-xs text-dust">{when.format(new Date(o.paidAt))}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-10 text-center text-sm text-dust">Nobody has bought anything in this period yet.</p>
      )}
    </section>
  );
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const FULL_DAYS = ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"];
const ENOUGH = 5;
const clock = (h: number) => `${h % 12 || 12}${h % 24 < 12 ? "am" : "pm"}`;

/** Which days and hours people buy on, from orders made on the store page */
function BusyTimes({ data }: { data: Insights }) {
  const total = data.weekdays.reduce((a, b) => a + b, 0);
  const top = Math.max(...data.weekdays);
  // The three hours in a row with the most orders. It can run past midnight.
  const three = (h: number) => data.hours[h]! + data.hours[(h + 1) % 24]! + data.hours[(h + 2) % 24]!;
  const from = data.hours.reduce((best, _, h) => (three(h) > three(best) ? h : best), 0);
  const tops = data.weekdays.flatMap((n, i) => (n === top ? [i] : []));
  return (
    <section aria-labelledby="busy-times" className={`${card} flex min-w-0 flex-col p-5 sm:p-6 lg:col-span-5`}>
      <h3 id="busy-times" className="text-lg font-semibold">When people buy</h3>
      {total < ENOUGH ? (
        <p className="my-auto py-8 text-center text-sm text-dust">After {ENOUGH} orders on your store page, you’ll see the best days and times to post your link.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-dust">
            {tops.length === 1 ? `Mostly on ${FULL_DAYS[tops[0]!]}, and ` : "Spread over the week, "}most often between {clock(from)} and {clock(from + 3)}. Post your link just before.
          </p>
          <ol className="mt-5 flex min-h-36 flex-1 gap-2">
            {data.weekdays.map((n, i) => (
              <li key={DAYS[i]} aria-label={`${FULL_DAYS[i]}: ${count(n, "order")}`} className="flex flex-1 flex-col items-center gap-1.5">
                <span aria-hidden="true" className="flex w-full flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="tabular text-xs font-semibold">{n || ""}</span>
                  <span className={`w-6 origin-bottom animate-[grow-y_.6s_ease-out] rounded-t ${n === top ? "bg-series" : "bg-series/40"}`} style={{ height: n ? `${(n / top) * 75}%` : "2px" }} />
                </span>
                <span aria-hidden="true" className="text-xs text-dust">{DAYS[i]}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
