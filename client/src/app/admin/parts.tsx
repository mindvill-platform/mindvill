import Link from "next/link";
import type { ReactNode } from "react";
import { actionLabel, adminDate, type AuditEntry } from "@/lib/admin";
import { formatNaira } from "@/lib/money";
import { Chip, type ChipTone } from "@/components/ui/chip";

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="font-display text-4xl font-medium leading-none tracking-tight">{children}</h1>
      {sub && <p className="mt-2 max-w-2xl text-dust">{sub}</p>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-sand bg-paper ${className}`}>{children}</section>;
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "danger" | ChipTone }) {
  if (tone === "neutral") return <span className="inline-flex h-6 items-center whitespace-nowrap rounded-lg bg-sand/70 px-2 text-xs font-medium text-ink/80">{children}</span>;
  return <Chip tone={tone === "danger" ? "bad" : tone}>{children}</Chip>;
}

export function Skeleton({ h = "h-64" }: { h?: string }) {
  return <div className={`${h} animate-pulse rounded-2xl bg-sand/60`} />;
}

/** A GET search form, so results have a shareable URL */
export function SearchForm({ placeholder, q, children }: { placeholder: string; q?: string; children?: ReactNode }) {
  return (
    <form className="mb-5 flex flex-wrap items-center gap-3">
      <input
        name="q"
        defaultValue={q}
        placeholder={placeholder}
        className="h-10 min-w-0 flex-1 rounded-full border border-sand bg-paper px-4 text-sm outline-none focus:border-accent sm:max-w-sm"
      />
      {children}
      <button type="submit" className="inline-flex h-10 items-center rounded-full bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">
        Search
      </button>
    </form>
  );
}

export function Checkbox({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} value="1" defaultChecked={checked} className="h-4 w-4 accent-forest" />
      {label}
    </label>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-sand p-8 text-center text-dust">{children}</p>;
}

function targetHref(entry: AuditEntry) {
  if (entry.targetType === "store") return `/admin/stores/${entry.targetId}`;
  if (entry.targetType === "setting") return "/admin/settings";
  if (entry.targetType === "academy") return "/admin/academy";
  return null;
}

function describeDetails(entry: AuditEntry) {
  const d = entry.details ?? {};
  if (entry.action === "setting.update") {
    // Naira settings are stored in kobo
    const naira = /\.(flat|flatFrom|cap|monthly|yearly)$/.test(entry.targetId);
    const show = (v: unknown) => (naira && typeof v === "number" ? (v === 0 ? "₦0" : formatNaira(v)) : JSON.stringify(v));
    return `${entry.targetId}: ${show(d.from)} → ${show(d.to)}`;
  }
  if (typeof d.store === "string") return d.store;
  if (typeof d.title === "string") return d.title;
  if (typeof d.buyerEmail === "string") return d.buyerEmail;
  return null;
}

export function AuditList({ entries, empty = "No admin actions yet." }: { entries: AuditEntry[]; empty?: string }) {
  if (entries.length === 0) return <Empty>{empty}</Empty>;
  return (
    <ul className="divide-y divide-sand overflow-hidden rounded-2xl border border-sand bg-paper">
      {entries.map((entry) => {
        const href = targetHref(entry);
        const what = describeDetails(entry);
        return (
          <li key={entry.id} className="p-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p>
                <span className="font-semibold">{actionLabel(entry.action)}</span>
                {what && (
                  <>
                    {" · "}
                    {href ? (
                      <Link href={href} className="text-accent hover:text-accent-dark">
                        {what}
                      </Link>
                    ) : (
                      what
                    )}
                  </>
                )}
              </p>
              <p className="text-xs text-dust">{adminDate.format(new Date(entry.createdAt))}</p>
            </div>
            {entry.reason && <p className="mt-1 text-dust">“{entry.reason}”</p>}
            <p className="mt-1 text-xs text-dust">by {entry.actorEmail}</p>
          </li>
        );
      })}
    </ul>
  );
}
