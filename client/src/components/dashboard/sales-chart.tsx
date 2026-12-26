"use client";

import { useId, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Insights } from "@/lib/api";
import { formatAmount } from "@/lib/money";
import { useAmountsHidden } from "./amounts";

// Dates here are calendar dates, read as UTC so no time zone can move them
const day = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" });
const dayLong = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
const month = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "short" });
const monthLong = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long", year: "numeric" });
export const dateLabel = (date: string, unit: Insights["unit"], long = false) =>
  (unit === "month" ? (long ? monthLong : month) : long ? dayLong : day).format(new Date(date));

/** The smallest of 1, 2, 2.5 or 5 × 10ⁿ naira that gives at most four steps. Returns kobo. */
export function niceStep(maxKobo: number) {
  const raw = Math.max(maxKobo / 100, 4) / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * power >= raw - 1e-9)! * power;
  return Math.max(step, 1) * 100;
}
const compact = new Intl.NumberFormat("en-NG", { notation: "compact", maximumFractionDigits: 1 });
const axis = (kobo: number, top: number) => `₦${top >= 1_000_000 ? compact.format(kobo / 100) : new Intl.NumberFormat("en-NG").format(kobo / 100)}`;

/** A smooth line that never dips below or above its points (monotone cubic), so ₦0 stays ₦0 */
function smooth(ys: number[]) {
  const n = ys.length;
  const w = 100 / (n - 1);
  const slope = ys.slice(1).map((y, i) => y - ys[i]!);
  const tangent = ys.map((_, i) => {
    const a = slope[i - 1], b = slope[i];
    if (a === undefined || b === undefined) return 0;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  let d = `M0,${ys[0]}`;
  for (let i = 0; i < n - 1; i++) {
    d += `C${(i + 1 / 3) * w},${ys[i]! + tangent[i]! / 3} ${(i + 2 / 3) * w},${ys[i + 1]! - tangent[i + 1]! / 3} ${(i + 1) * w},${ys[i + 1]}`;
  }
  return d;
}

export function SalesChart({ data }: { data: Insights }) {
  const hidden = useAmountsHidden();
  const area = useId();
  const [at, setAt] = useState<number | null>(null);
  const { current, previous, unit } = data;
  const n = current.points.length;
  const max = Math.max(...current.points.map((p) => p.earned), ...previous.points.map((p) => p.earned));
  const step = max ? niceStep(max) : 100_000; // nothing yet: a plain ₦0 to ₦4,000
  const top = Math.max(step * Math.ceil(max / step), step * 4);
  const y = (kobo: number) => 100 - (kobo / top) * 100;
  const line = smooth(current.points.map((p) => y(p.earned)));
  const before = smooth(previous.points.map((p) => y(p.earned)));
  const compare = previous.earned > 0;
  const ticks = [...new Set([0, 1, 2, 3, 4].map((i) => Math.round((i * (n - 1)) / 4)))];
  const active = at === null || at >= n ? null : at;

  const point = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt(Math.min(n - 1, Math.max(0, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))));
  };
  const key = (e: KeyboardEvent) => {
    const now = active ?? n - 1;
    const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: n - 1 }[e.key];
    if (e.key === "Escape") setAt(null);
    if (next === undefined) return;
    e.preventDefault();
    setAt(Math.min(n - 1, Math.max(0, next)));
  };
  const money = (kobo: number) => (hidden ? "Hidden" : formatAmount(kobo));
  const say = (i: number) => `${dateLabel(current.points[i]!.date, unit, true)}: ${money(current.points[i]!.earned)}, ${count(current.points[i]!.sales, "sale")}`;

  return (
    <div>
      <div className="flex pt-3">
        <div aria-hidden="true" className={`relative mr-3 h-56 shrink-0 text-right text-xs text-dust tabular sm:h-64 ${hidden ? "select-none blur-[6px]" : ""}`}>
          {/* The widest label sets the column's width */}
          <span className="invisible">{axis(top, top)}</span>
          {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => (
            <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(v)}%` }}>{axis(v, top)}</span>
          ))}
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label={`Sales chart. Use the left and right arrow keys to go through the ${unit}s.`}
          aria-valuemin={0}
          aria-valuemax={n - 1}
          aria-valuenow={active ?? n - 1}
          aria-valuetext={say(active ?? n - 1)}
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={(e) => e.pointerType !== "touch" && setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={key}
          className="relative h-56 min-w-0 flex-1 cursor-crosshair touch-pan-y rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent sm:h-64"
        >
          {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => (
            <span key={v} className="absolute inset-x-0 h-px bg-sand" style={{ top: `${y(v)}%` }} />
          ))}
          {/* Keyed by what's plotted, so a new period draws itself in */}
          <div key={`${data.range}-${data.source}`} aria-hidden="true" className="absolute inset-0 animate-[draw-in_.9s_cubic-bezier(.3,.7,.2,1)_both]">
          {/* The lines under the curve are a background cut to its shape, so they keep their angle at any width */}
          <span className="absolute inset-0 bg-gradient-to-b from-series/16 to-series/2" style={{ clipPath: `url(#${area})` }}><span className="hatch absolute inset-0 text-series/30" /></span>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            <clipPath id={area} clipPathUnits="objectBoundingBox"><path d={`${line}L100,100L0,100Z`} transform="scale(.01)" /></clipPath>
            {compare && <path d={before} fill="none" className="stroke-dust/70" strokeWidth="1.5" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />}
            <path d={line} fill="none" className="stroke-series" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          </div>
          {active !== null && (
            <>
              <span className="pointer-events-none absolute inset-y-0 w-px bg-dust/60" style={{ left: `${(active / (n - 1)) * 100}%` }} />
              <span className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-series ring-2 ring-paper" style={{ left: `${(active / (n - 1)) * 100}%`, top: `${y(current.points[active]!.earned)}%` }} />
              <div
                className="pointer-events-none absolute -top-2 z-10 w-max rounded-2xl border border-sand bg-paper px-3.5 py-2.5 text-sm shadow-lg"
                style={active > (n - 1) / 2 ? { right: `calc(${100 - (active / (n - 1)) * 100}% + 12px)` } : { left: `calc(${(active / (n - 1)) * 100}% + 12px)` }}
              >
                <p className="text-xs text-dust">{dateLabel(current.points[active]!.date, unit, true)}</p>
                <p className="mt-1 flex items-center gap-2"><span className="h-0.5 w-3 rounded bg-series" /><strong className="font-semibold">{money(current.points[active]!.earned)}</strong> <span className="text-dust">{count(current.points[active]!.sales, "sale")}</span></p>
                {compare && (
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-dust"><span className="w-3 border-t-2 border-dashed border-dust/70" /><span className="font-semibold text-ink">{money(previous.points[active]!.earned)}</span> {dateLabel(previous.points[active]!.date, unit, true)}</p>
                )}
              </div>
            </>
          )}
          <div aria-hidden="true" className="absolute inset-x-0 top-full pt-2.5 text-xs text-dust">
            {ticks.map((i, k) => (
              <span key={i} className={`absolute whitespace-nowrap ${k % 2 ? "hidden sm:inline" : ""}`} style={{ left: `${(i / (n - 1)) * 100}%`, transform: `translateX(${k === 0 ? 0 : k === ticks.length - 1 ? -100 : -50}%)` }}>
                {dateLabel(current.points[i]!.date, unit)}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-11 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-xs text-dust">
        {compare ? (
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <span className="flex items-center gap-2"><span className="h-0.5 w-4 rounded bg-series" /> This period</span>
            <span className="flex items-center gap-2"><span className="w-4 border-t-2 border-dashed border-dust/70" /> The one before</span>
          </p>
        ) : <span />}
        <details className="group w-full open:order-last sm:w-auto sm:open:w-full">
          <summary className="cursor-pointer list-none font-semibold text-ink/80 hover:underline [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">See as a table</span><span className="hidden group-open:inline">Hide the table</span>
          </summary>
          <div className="mt-3 max-h-64 overflow-y-auto rounded-2xl border border-sand">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-cream text-xs"><tr><th className="px-4 py-2 font-semibold">{unit === "month" ? "Month" : "Day"}</th><th className="px-4 py-2 text-right font-semibold">Sales</th><th className="px-4 py-2 text-right font-semibold">You made</th></tr></thead>
              <tbody className="divide-y divide-sand">
                {[...current.points].reverse().map((p) => (
                  <tr key={p.date}><td className="px-4 py-2">{dateLabel(p.date, unit, true)}</td><td className="tabular px-4 py-2 text-right">{p.sales}</td><td className="tabular px-4 py-2 text-right text-ink">{money(p.earned)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </div>
  );
}

export const count = (n: number, noun: string, many = `${noun}s`) => `${n.toLocaleString("en-NG")} ${n === 1 ? noun : many}`;
