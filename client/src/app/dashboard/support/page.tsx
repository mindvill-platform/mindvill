import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { apiFetch, type TicketSummary } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { brand } from "@/lib/brand";
import { STATUS, supportDate, ticketRef, topicLabel } from "@/lib/support";

export const metadata: Metadata = { title: "Support" };

export default function SupportPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-[2.4rem] font-medium leading-none tracking-tight sm:text-5xl">Support</h1>
        <Link href="/dashboard/support/new" className="inline-flex h-11 items-center rounded-full bg-forest px-5 text-sm font-semibold text-cream hover:bg-forest-soft">
          New ticket
        </Link>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[1.75rem] bg-sand/60" />}>
        <Tickets />
      </Suspense>
    </div>
  );
}

async function Tickets() {
  await getCurrentUser();
  const { tickets, firstResponseHours } = await apiFetch<{ tickets: TicketSummary[]; firstResponseHours: number }>("/support");
  const open = tickets.filter((t) => t.status !== "resolved");
  const done = tickets.filter((t) => t.status === "resolved");

  return (
    <>
      <section className="rounded-[1.75rem] bg-forest p-6 text-cream sm:p-7">
        <p className="font-display text-2xl font-medium leading-tight">Real people, and you can always see where things stand.</p>
        <p className="mt-2 max-w-2xl text-sm text-cream/75">
          Every message gets a ticket number and a status. We aim to reply within {firstResponseHours}{" "}
          {firstResponseHours === 1 ? "hour" : "hours"}, and money questions go to the front of the queue. You can also email{" "}
          <a href={`mailto:${brand.supportEmail}`} className="font-semibold text-accent-light hover:text-cream">
            {brand.supportEmail}
          </a>
          .
        </p>
      </section>

      {tickets.length === 0 ? (
        <p className="rounded-[1.5rem] border border-dashed border-sand p-8 text-center text-dust">
          No tickets yet. If something isn&apos;t working, open one and we&apos;ll get back to you.
        </p>
      ) : (
        <>
          <TicketList title="Open" tickets={open} empty="Nothing open. Good." />
          {done.length > 0 && <TicketList title="Resolved" tickets={done} />}
        </>
      )}
    </>
  );
}

function TicketList({ title, tickets, empty }: { title: string; tickets: TicketSummary[]; empty?: string }) {
  return (
    <section>
      <h2 className="font-display mb-3 text-2xl font-medium">{title}</h2>
      {tickets.length === 0 ? (
        <p className="rounded-[1.5rem] border border-dashed border-sand p-6 text-center text-dust">{empty}</p>
      ) : (
        <ul className="divide-y divide-sand overflow-hidden rounded-[1.75rem] border border-sand bg-paper">
          {tickets.map((t) => (
            <li key={t.id}>
              <Link href={`/dashboard/support/${t.id}`} className="flex items-start justify-between gap-3 p-4 hover:bg-cream/60 sm:p-5">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{t.subject}</p>
                  <p className="text-sm text-dust">
                    {ticketRef(t.number)} · {topicLabel(t.topic)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS[t.status].tone}`}>{STATUS[t.status].label}</span>
                  <p className="mt-1 text-xs text-dust">{supportDate.format(new Date(t.lastMessageAt))}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
