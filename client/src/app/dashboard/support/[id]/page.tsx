import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiFetch, ApiError, type TicketDetail } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { brand } from "@/lib/brand";
import { formatNaira } from "@/lib/money";
import { STATUS, supportDate, ticketRef, topicLabel } from "@/lib/support";
import { Alert } from "@/components/ui/alert";
import { Rating, ReplyForm, ResolveButton } from "./ticket-actions";

export const metadata: Metadata = { title: "Ticket" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function TicketPage({ params, searchParams }: PageProps<"/dashboard/support/[id]">) {
  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/dashboard/support" className="text-sm font-semibold text-accent hover:text-accent-dark">
        ← Support
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[1.75rem] bg-sand/60" />}>
        <Ticket params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Ticket({ params, searchParams }: PageProps<"/dashboard/support/[id]">) {
  await getCurrentUser();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const isNew = (await searchParams).new === "1";
  let data: TicketDetail;
  try {
    data = await apiFetch<TicketDetail>(`/support/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const { ticket, messages, sale } = data;
  const status = STATUS[ticket.status];

  return (
    <>
      <header>
        <p className="text-sm text-dust">
          {ticketRef(ticket.number)} · {topicLabel(ticket.topic)} · opened {supportDate.format(new Date(ticket.createdAt))}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-[2rem] font-medium leading-tight">{ticket.subject}</h1>
          <span className={`inline-flex rounded-full px-3 py-1 text-sm font-medium ${status.tone}`}>{status.label}</span>
        </div>
      </header>

      {isNew && (
        <Alert tone="success">
          Ticket {ticketRef(ticket.number)} is open. We&apos;ve sent a confirmation to your email, and we&apos;ll reply here.
        </Alert>
      )}
      {ticket.status === "awaiting_creator" && <Alert tone="info">We&apos;re waiting for your reply to move this forward.</Alert>}

      {sale && (
        <section className="rounded-[1.5rem] border border-sand bg-paper p-4 text-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-dust">About this sale</p>
          <p className="mt-1 font-semibold">
            {sale.buyerName || sale.buyerEmail} · {sale.productTitle}
          </p>
          <p className="text-dust">
            {sale.amount ? formatNaira(sale.amount) : "Gift"} · {supportDate.format(new Date(sale.paidAt ?? sale.createdAt))}
          </p>
        </section>
      )}

      <ol className="space-y-3">
        {messages.map((m) => {
          const mine = m.author === "creator";
          return (
            <li key={m.id} className={`rounded-[1.5rem] p-4 sm:p-5 ${mine ? "border border-sand bg-paper" : "bg-forest text-cream"}`}>
              <p className={`text-xs ${mine ? "text-dust" : "text-cream/70"}`}>
                <span className="font-semibold">{mine ? "You" : `${brand.name} support`}</span> · {supportDate.format(new Date(m.createdAt))}
              </p>
              <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed">{m.body}</p>
            </li>
          );
        })}
      </ol>

      {ticket.status === "resolved" ? (
        <section className="space-y-4 rounded-[1.75rem] border border-sand bg-paper p-5">
          <Rating ticketId={ticket.id} rating={ticket.rating} />
          <div className="border-t border-sand pt-4">
            <p className="mb-2 text-sm text-dust">Still not sorted? Reply and the ticket opens again.</p>
            <ReplyForm ticketId={ticket.id} />
          </div>
        </section>
      ) : (
        <section className="space-y-3 rounded-[1.75rem] border border-sand bg-paper p-5">
          <ReplyForm ticketId={ticket.id} />
          <ResolveButton ticketId={ticket.id} />
        </section>
      )}
    </>
  );
}
