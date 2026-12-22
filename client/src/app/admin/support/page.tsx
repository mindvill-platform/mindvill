import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { adminFetch, type QueueTicket, type SupportMetrics } from "@/lib/admin";
import { formatMinutes, STAFF_STATUS, supportDate, ticketRef, topicLabel } from "@/lib/support";
import { Badge, Card, Checkbox, Empty, PageTitle, SearchForm, Skeleton } from "../parts";

export const metadata: Metadata = { title: "Support" };

export default function AdminSupport({ searchParams }: PageProps<"/admin/support">) {
  return (
    <>
      <PageTitle sub="Oldest first, payout tickets on top. A ticket turns red when nobody has replied within the response target.">
        Support
      </PageTitle>
      <Suspense fallback={<Skeleton h="h-28" />}>
        <Metrics />
      </Suspense>
      <Suspense fallback={<Skeleton />}>
        <Queue searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Metrics() {
  await getCurrentUser();
  const m = await adminFetch<SupportMetrics>("/tickets/metrics");
  const d = m.last30Days;
  const within = d.answered ? Math.round((d.withinTarget / d.answered) * 100) : null;
  const tiles = [
    { label: "Median first reply", value: formatMinutes(d.medianFirstResponseMin) },
    { label: `Replied within ${m.targetHours} h`, value: within === null ? "No data yet" : `${within}%` },
    { label: "Median time to resolve", value: formatMinutes(d.medianResolutionMin) },
    { label: "Average rating", value: d.averageRating === null ? "No ratings yet" : `${d.averageRating} / 5`, note: d.ratings ? `${d.ratings} ratings` : undefined },
  ];
  return (
    <div className="mb-8">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <Card key={t.label} className="p-4">
            <p className="text-sm text-dust">{t.label}</p>
            <p className="font-display mt-1 text-2xl font-medium">{t.value}</p>
            {t.note && <p className="text-xs text-dust">{t.note}</p>}
          </Card>
        ))}
      </div>
      <p className="mt-2 text-xs text-dust">
        Last 30 days, {d.created} tickets. Computed from ticket timestamps. The target is in Settings.
      </p>
    </div>
  );
}

const STATUSES = [
  { value: "unresolved", label: "Not resolved" },
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "awaiting_creator", label: "Awaiting creator" },
  { value: "resolved", label: "Resolved" },
  { value: "all", label: "All" },
];

async function Queue({ searchParams }: Pick<PageProps<"/admin/support">, "searchParams">) {
  await getCurrentUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = typeof sp.status === "string" && STATUSES.some((s) => s.value === sp.status) ? sp.status : "unresolved";
  const overdue = sp.overdue === "1";
  const params = new URLSearchParams({ status });
  if (q) params.set("q", q);
  if (overdue) params.set("overdue", "1");
  const { tickets, targetHours } = await adminFetch<{ tickets: QueueTicket[]; targetHours: number }>(`/tickets?${params}`);

  return (
    <>
      <SearchForm placeholder="MV-1001, subject or email" q={q}>
        <select name="status" defaultValue={status} className="h-10 rounded-full border border-sand bg-paper px-3 text-sm">
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <Checkbox name="overdue" label={`No reply after ${targetHours} h`} checked={overdue} />
      </SearchForm>
      {tickets.length === 0 ? (
        <Empty>No tickets here.</Empty>
      ) : (
        <ul className="divide-y divide-sand overflow-hidden rounded-[1.5rem] border border-sand bg-paper">
          {tickets.map((t) => (
            <li key={t.id} className={t.overdue ? "bg-clay/5" : ""}>
              <Link href={`/admin/support/${t.id}`} className="flex items-start justify-between gap-3 p-4 hover:bg-cream/60">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{t.subject}</p>
                  <p className="truncate text-sm text-dust">
                    {ticketRef(t.number)} · {topicLabel(t.topic)} · {t.storeName ?? t.creatorName ?? t.creatorEmail}
                  </p>
                </div>
                <div className="shrink-0 space-y-1 text-right">
                  <div className="flex flex-wrap justify-end gap-1">
                    {t.overdue && <Badge tone="danger">Overdue</Badge>}
                    {t.topic === "payout" && t.status !== "resolved" && <Badge tone="danger">Payout</Badge>}
                    <Badge tone={t.status === "resolved" ? "good" : "neutral"}>{STAFF_STATUS[t.status]}</Badge>
                  </div>
                  <p className="text-xs text-dust">Opened {supportDate.format(new Date(t.createdAt))}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
