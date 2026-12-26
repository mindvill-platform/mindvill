import Link from "next/link";
import type { ReactNode } from "react";
import type { EarningsTotals } from "@/lib/api";
import { Amount } from "./amounts";

/** A figure on the left and a small drawing on the right that stirs when you point at the card */
function Card({ label, href, value, note, art, wide = false }: { label: string; href: string; value: ReactNode; note: ReactNode; art: ReactNode; wide?: boolean }) {
  return (
    <div className={`group relative flex min-w-0 overflow-hidden rounded-2xl border border-sand bg-paper transition-[border-color,translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-[0_14px_30px_-20px_rgba(0,0,0,.45)] ${wide ? "col-span-2" : ""}`}>
      <div className="min-w-0 flex-1 p-4 sm:p-5">
        <dt className="text-sm text-dust">{label}</dt>
        <dd className="font-display tabular mt-1.5 text-[1.9rem] leading-none sm:text-[2.1rem]">
          <Link href={href} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent">{value}</Link>
        </dd>
        <dd className="mt-2 text-xs leading-relaxed text-dust">{note}</dd>
      </div>
      <div aria-hidden="true" className={`relative w-28 shrink-0 place-items-center border-l border-sand bg-cream/70 text-dust ${wide ? "grid" : "hidden xl:grid"}`}>{art}</div>
    </div>
  );
}

const sheet = "absolute rounded-md border border-dust/40 bg-paper transition-transform duration-300 ease-out";

/** Banknotes that fan out */
const Notes = (
  <span className="relative block h-16 w-20">
    <span className={`${sheet} inset-x-1 top-1 h-10 rotate-6 opacity-60 group-hover:translate-x-1 group-hover:-translate-y-1.5 group-hover:rotate-12`} />
    <span className={`${sheet} inset-x-1 top-3 h-10 rotate-1 opacity-80 group-hover:rotate-3`} />
    <span className={`${sheet} inset-x-1 top-5 grid h-10 -rotate-3 place-items-center group-hover:-translate-x-1 group-hover:translate-y-0.5 group-hover:-rotate-6`}>
      <span className="grid h-6 w-6 place-items-center rounded-full border border-accent/50 text-xs font-bold text-accent">₦</span>
    </span>
  </span>
);
const lines = <span className="absolute inset-x-2.5 top-3 space-y-1.5"><span className="block h-0.5 w-1/2 rounded bg-accent" /><span className="block h-px bg-dust/50" /><span className="block h-px bg-dust/50" /><span className="block h-px w-2/3 bg-dust/50" /></span>;
/** Finished pages in a stack */
const Stack = (
  <span className="relative block h-18 w-16">
    <span className={`${sheet} left-4 top-1 h-15 w-11 opacity-50 group-hover:translate-x-2 group-hover:rotate-6`} />
    <span className={`${sheet} left-2 top-0.5 h-16 w-11 opacity-75 group-hover:translate-x-0.5 group-hover:rotate-2`} />
    <span className={`${sheet} left-0 top-0 h-17 w-12 group-hover:-translate-x-1 group-hover:-rotate-3`}>{lines}</span>
  </span>
);
/** A page still being written */
const Draft = (
  <span className="relative block h-18 w-16">
    <span className={`${sheet} left-1.5 top-0 h-17 w-12 border-dashed`}>
      <span className="absolute inset-x-2.5 top-3 space-y-1.5"><span className="block h-0.5 w-1/2 rounded bg-dust/60" /><span className="block h-px origin-left bg-dust/50 transition-transform duration-500 group-hover:scale-x-50" /><span className="block h-px w-1/2 origin-left bg-dust/50 transition-transform duration-500 group-hover:scale-x-150" /></span>
    </span>
    <span className="absolute bottom-1 right-3.5 block h-10 w-1.5 origin-bottom rotate-[32deg] rounded-t-sm rounded-b-full bg-accent transition-transform duration-500 group-hover:-translate-x-3 group-hover:rotate-[42deg]" />
  </span>
);

/** All time. Earnings are the same figures as the Earnings page: online sales only. */
export function Numbers({ totals, open, live, drafts }: { totals: EarningsTotals | null; open: boolean | null; live: number; drafts: number }) {
  const parts = totals
    ? [
        { kobo: totals.awaitingSettlement, label: "awaiting settlement" },
        { kobo: totals.settled, label: "settled to bank" },
        { kobo: totals.refunded, label: "refunded" },
        { kobo: totals.owedBack, label: "owed back" },
      ].filter((p) => p.kobo > 0)
    : [];
  const empty = !totals ? "We couldn’t load this. Refresh to try again." : open === false ? "Online payments open soon" : "No online sales yet";
  return (
    <section aria-label="Your numbers">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Card
          wide
          label="Earned online, all time"
          href="/dashboard/payouts"
          value={totals ? <Amount kobo={totals.earned} /> : <span aria-label="Not available">–</span>}
          note={parts.length ? (
            <span className="flex flex-wrap gap-x-3 gap-y-0.5">
              {parts.map((p) => <span key={p.label}><Amount kobo={p.kobo} className="font-semibold text-ink" /> {p.label}</span>)}
            </span>
          ) : empty}
          art={Notes}
        />
        <Card label="Live" href="/dashboard/products" value={live} note={live === 1 ? "product" : "products"} art={Stack} />
        <Card label="Drafts" href="/dashboard/products" value={drafts} note={drafts ? "waiting to publish" : "all clear"} art={Draft} />
      </dl>
    </section>
  );
}
