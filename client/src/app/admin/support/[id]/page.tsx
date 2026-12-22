import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { adminFetch, type SupportTicketDetail } from "@/lib/admin";
import { formatNaira } from "@/lib/money";
import { formatMinutes, STAFF_STATUS, supportDate, ticketRef, topicLabel } from "@/lib/support";
import { Badge, Card, Skeleton } from "../../parts";
import { StaffReplyForm, StatusButtons } from "./staff-actions";

export const metadata: Metadata = { title: "Ticket" };

export default function AdminTicketPage({ params }: PageProps<"/admin/support/[id]">) {
  return (
    <>
      <Link href="/admin/support" className="text-sm font-semibold text-accent hover:text-accent-dark">
        ← Support queue
      </Link>
      <Suspense fallback={<Skeleton h="h-96" />}>
        <Ticket params={params} />
      </Suspense>
    </>
  );
}

const minutesBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000);

async function Ticket({ params }: Pick<PageProps<"/admin/support/[id]">, "params">) {
  await getCurrentUser();
  const { id } = await params;
  const { ticket, messages, sale, otherTickets } = await adminFetch<SupportTicketDetail>(`/tickets/${encodeURIComponent(id)}`);

  return (
    <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_18rem]">
      <div className="min-w-0 space-y-5">
        <header>
          <p className="text-sm text-dust">
            {ticketRef(ticket.number)} · {topicLabel(ticket.topic)} · opened {supportDate.format(new Date(ticket.createdAt))}
          </p>
          <h1 className="font-display mt-1 text-3xl font-medium leading-tight">{ticket.subject}</h1>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone={ticket.status === "resolved" ? "good" : "neutral"}>{STAFF_STATUS[ticket.status]}</Badge>
            {ticket.overdue && <Badge tone="danger">Past the response target</Badge>}
            {ticket.topic === "payout" && <Badge tone="danger">Payout</Badge>}
          </div>
        </header>

        <ol className="space-y-3">
          {messages.map((m) => (
            <li key={m.id} className={`rounded-[1.25rem] p-4 ${m.author === "support" ? "bg-forest text-cream" : "border border-sand bg-paper"}`}>
              <p className={`text-xs ${m.author === "support" ? "text-cream/70" : "text-dust"}`}>
                <span className="font-semibold">{m.author === "support" ? `Support (${m.authorEmail})` : (ticket.creatorName ?? m.authorEmail)}</span>
                {" · "}
                {supportDate.format(new Date(m.createdAt))}
              </p>
              <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed">{m.body}</p>
            </li>
          ))}
        </ol>

        <Card className="p-4">
          <StaffReplyForm ticketId={ticket.id} resolved={ticket.status === "resolved"} />
        </Card>
      </div>

      <aside className="space-y-4">
        <Card className="p-4 text-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-dust">Creator</p>
          <p className="mt-1 font-semibold">{ticket.creatorName ?? ticket.creatorEmail}</p>
          <p className="break-all text-dust">{ticket.creatorEmail}</p>
          {ticket.storeId && (
            <Link href={`/admin/stores/${ticket.storeId}`} className="mt-1 inline-block font-semibold text-accent hover:text-accent-dark">
              {ticket.storeName} →
            </Link>
          )}
        </Card>

        {sale && (
          <Card className="p-4 text-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-dust">Linked sale</p>
            <p className="mt-1 font-semibold">{sale.productTitle}</p>
            <p className="text-dust">
              {sale.buyerName ? `${sale.buyerName} · ` : ""}
              {sale.buyerEmail}
            </p>
            <p className="text-dust">
              {sale.amount ? formatNaira(sale.amount) : "Gift"} · {sale.status} · {sale.source === "manual" ? "added by seller" : "checkout"}
            </p>
            <p className="text-dust">{supportDate.format(new Date(sale.paidAt ?? sale.createdAt))}</p>
            {sale.heldAt && <p className="mt-1 text-clay">On hold: {sale.holdReason}</p>}
          </Card>
        )}

        <Card className="p-4 text-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-dust">Timing</p>
          <dl className="mt-1 space-y-1">
            <div className="flex justify-between gap-2"><dt className="text-dust">First reply</dt><dd>{ticket.firstResponseAt ? formatMinutes(minutesBetween(ticket.createdAt, ticket.firstResponseAt)) : "Not yet"}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-dust">Resolved in</dt><dd>{ticket.resolvedAt ? formatMinutes(minutesBetween(ticket.createdAt, ticket.resolvedAt)) : "Not yet"}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-dust">Rating</dt><dd>{ticket.rating ? `${ticket.rating} / 5` : "None"}</dd></div>
          </dl>
        </Card>

        <Card className="p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-dust">Set status</p>
          <StatusButtons ticketId={ticket.id} status={ticket.status} />
        </Card>

        {otherTickets.length > 0 && (
          <Card className="p-4 text-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-dust">Other tickets from this creator</p>
            <ul className="mt-1 space-y-1">
              {otherTickets.map((t) => (
                <li key={t.id}>
                  <Link href={`/admin/support/${t.id}`} className="text-accent hover:text-accent-dark">
                    {ticketRef(t.number)}
                  </Link>{" "}
                  <span className="text-dust">· {STAFF_STATUS[t.status]} · {t.subject}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </aside>
    </div>
  );
}
