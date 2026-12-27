// Support tickets (Addendum A §9 and §14). Creators open tickets from the dashboard; the support
// team answers in the admin panel. Every ticket gets an ID, a confirmation email and a status the
// creator can always see. Response times are computed from stored timestamps, never typed in.
import { and, asc, count, desc, eq, gte, ilike, isNull, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "../db/index.js";
import { orders, products, profiles, stores, ticketMessages, tickets, type Ticket } from "../db/schema.js";
import { env } from "../env.js";
import { escapeHtml, sendEmail } from "../lib/email.js";
import { HttpError } from "../lib/errors.js";
import { takeTurns } from "../lib/limit.js";
import { getSetting } from "./settings.js";

export type TicketStatus = Ticket["status"];
export type TicketTopic = Ticket["topic"];

export const MAX_OPEN_TICKETS = 10;
export const MAX_NEW_TICKETS_PER_DAY = 20;

export const ticketRef = (number: number) => `MV-${number}`;

// ---------- Emails ----------

function ticketEmail(opts: { to: string; ticket: Ticket; heading: string; lines: string[]; quote?: string; cta: string }) {
  const ref = ticketRef(opts.ticket.number);
  const link = `${env.siteUrl}/dashboard/support/${opts.ticket.id}`;
  const text = [
    opts.heading,
    "",
    ...opts.lines,
    ...(opts.quote ? ["", ...opts.quote.split("\n").map((l) => `> ${l}`)] : []),
    "",
    `${opts.cta}: ${link}`,
    "",
    `Ticket ${ref} · ${opts.ticket.subject}`,
    `${env.brandName} support`,
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f4ede1;font-family:Arial,Helvetica,sans-serif;color:#1d1b17">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
  <p style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#6f675a;margin:0 0 8px">${escapeHtml(env.brandName)} support · ${ref}</p>
  <h1 style="font-size:22px;line-height:1.3;margin:0 0 16px">${escapeHtml(opts.heading)}</h1>
  ${opts.lines.map((l) => `<p style="font-size:16px;line-height:1.5;margin:0 0 12px">${escapeHtml(l)}</p>`).join("\n  ")}
  ${opts.quote ? `<div style="border-left:3px solid #315cff;background:#fbf7f0;padding:12px 16px;margin:16px 0;white-space:pre-wrap;font-size:15px;line-height:1.5">${escapeHtml(opts.quote)}</div>` : ""}
  <a href="${link}" style="display:inline-block;background:#0f3a2b;color:#f4ede1;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px;margin-top:8px">${escapeHtml(opts.cta)}</a>
  <p style="font-size:13px;color:#6f675a;margin:24px 0 0">Ticket ${ref}: ${escapeHtml(opts.ticket.subject)}</p>
</div></body></html>`;
  return sendEmail({ to: opts.to, subject: `[${ref}] ${opts.ticket.subject}`, text, html, replyTo: env.supportEmail });
}

async function creatorEmail(ticket: Ticket) {
  const [row] = await db.select({ email: profiles.email }).from(profiles).where(eq(profiles.id, ticket.creatorId));
  return row?.email ?? null;
}

// ---------- Creator side ----------

async function ownedTicket(creatorId: string, ticketId: string) {
  const [ticket] = await db.select().from(tickets).where(and(eq(tickets.id, ticketId), eq(tickets.creatorId, creatorId)));
  if (!ticket) throw new HttpError(404, "Ticket not found", "not_found");
  return ticket;
}

export async function listMyTickets(creatorId: string) {
  return db
    .select({
      id: tickets.id,
      number: tickets.number,
      subject: tickets.subject,
      topic: tickets.topic,
      status: tickets.status,
      createdAt: tickets.createdAt,
      lastMessageAt: tickets.lastMessageAt,
    })
    .from(tickets)
    .where(eq(tickets.creatorId, creatorId))
    .orderBy(desc(tickets.lastMessageAt))
    .limit(200);
}

/** The creator's own sale, to link to a ticket. 404 for anyone else's. */
async function ownSale(creatorId: string, orderId: string) {
  const [row] = await db
    .select({ id: orders.id })
    .from(orders)
    .innerJoin(stores, eq(orders.storeId, stores.id))
    .where(and(eq(orders.id, orderId), eq(stores.ownerId, creatorId)));
  if (!row) throw new HttpError(404, "That sale wasn't found in your store", "order_not_found");
  return row.id;
}

export async function createTicket(
  creator: { id: string; email: string },
  input: { subject: string; topic: TicketTopic; body: string; orderId: string | null },
) {
  const orderId = input.orderId ? await ownSale(creator.id, input.orderId) : null;

  const ticket = await db.transaction(async (tx) => {
    await takeTurns(tx, `tickets:${creator.id}`);
    const [open] = await tx
      .select({ n: count() })
      .from(tickets)
      .where(and(eq(tickets.creatorId, creator.id), ne(tickets.status, "resolved")));
    if ((open?.n ?? 0) >= MAX_OPEN_TICKETS) {
      throw new HttpError(429, `You have ${MAX_OPEN_TICKETS} open tickets. Add to one of them, or wait until they're resolved.`, "too_many_open");
    }
    const [today] = await tx
      .select({ n: count() })
      .from(tickets)
      .where(and(eq(tickets.creatorId, creator.id), gte(tickets.createdAt, new Date(Date.now() - 86_400_000))));
    if ((today?.n ?? 0) >= MAX_NEW_TICKETS_PER_DAY) {
      throw new HttpError(429, "You've opened a lot of tickets today. Please add to an existing one.", "too_many_today");
    }
    const [t] = await tx
      .insert(tickets)
      .values({ creatorId: creator.id, subject: input.subject, topic: input.topic, orderId })
      .returning();
    await tx.insert(ticketMessages).values({ ticketId: t!.id, author: "creator", authorId: creator.id, authorEmail: creator.email, body: input.body });
    return t!;
  });

  const hours = await getSetting("support.firstResponseHours");
  const emailSent = await ticketEmail({
    to: creator.email,
    ticket,
    heading: `We got your message (${ticketRef(ticket.number)})`,
    lines: [
      `Thanks for writing in. A person on the ${env.brandName} team will reply, usually within ${hours} ${hours === 1 ? "hour" : "hours"}.`,
      "You can follow the ticket and add details from your dashboard at any time. Quote the ticket number if you contact us another way.",
    ],
    quote: input.body,
    cta: "View your ticket",
  });
  return { ticket, emailSent };
}

/** One ticket with its thread. The linked sale is shown in seller terms. */
export async function getMyTicket(creatorId: string, ticketId: string) {
  const ticket = await ownedTicket(creatorId, ticketId);
  // Creators see "support", not which team member's email replied
  const messages = (await threadOf(ticket.id)).map(({ authorEmail, ...m }) => ({ ...m, authorEmail: m.author === "creator" ? authorEmail : null }));
  return { ticket, messages, sale: ticket.orderId ? await saleSummary(ticket.orderId) : null };
}

export async function addCreatorMessage(creator: { id: string; email: string }, ticketId: string, body: string) {
  const ticket = await ownedTicket(creator.id, ticketId);
  const now = new Date();
  // A reply from the creator puts the ticket back in support's queue
  const status: TicketStatus = ticket.status === "in_progress" ? "in_progress" : "open";
  await db.transaction(async (tx) => {
    await tx.insert(ticketMessages).values({ ticketId, author: "creator", authorId: creator.id, authorEmail: creator.email, body });
    await tx
      .update(tickets)
      .set({ status, lastMessageAt: now, ...(ticket.status === "resolved" ? { resolvedAt: null, rating: null, ratedAt: null } : {}) })
      .where(eq(tickets.id, ticketId));
  });
  return getMyTicket(creator.id, ticketId);
}

export async function resolveMyTicket(creatorId: string, ticketId: string) {
  const ticket = await ownedTicket(creatorId, ticketId);
  if (ticket.status !== "resolved") {
    await db.update(tickets).set({ status: "resolved", resolvedAt: new Date() }).where(eq(tickets.id, ticketId));
  }
  return getMyTicket(creatorId, ticketId);
}

export async function rateMyTicket(creatorId: string, ticketId: string, rating: number) {
  const ticket = await ownedTicket(creatorId, ticketId);
  if (ticket.status !== "resolved") throw new HttpError(409, "You can rate a ticket once it's resolved", "not_resolved");
  await db.update(tickets).set({ rating, ratedAt: new Date() }).where(eq(tickets.id, ticketId));
  return getMyTicket(creatorId, ticketId);
}

// ---------- Shared ----------

function threadOf(ticketId: string) {
  return db
    .select({ id: ticketMessages.id, author: ticketMessages.author, authorEmail: ticketMessages.authorEmail, body: ticketMessages.body, createdAt: ticketMessages.createdAt })
    .from(ticketMessages)
    .where(eq(ticketMessages.ticketId, ticketId))
    .orderBy(asc(ticketMessages.createdAt));
}

async function saleSummary(orderId: string) {
  const [row] = await db
    .select({
      id: orders.id,
      buyerEmail: orders.buyerEmail,
      buyerName: orders.buyerName,
      amount: orders.amount,
      status: orders.status,
      source: orders.source,
      paidAt: orders.paidAt,
      createdAt: orders.createdAt,
      heldAt: orders.heldAt,
      holdReason: orders.holdReason,
      productTitle: products.title,
    })
    .from(orders)
    .innerJoin(products, eq(orders.productId, products.id))
    .where(eq(orders.id, orderId));
  return row ?? null;
}

// ---------- Support team (admin panel) ----------

const ticketRow = {
  id: tickets.id,
  number: tickets.number,
  subject: tickets.subject,
  topic: tickets.topic,
  status: tickets.status,
  createdAt: tickets.createdAt,
  lastMessageAt: tickets.lastMessageAt,
  firstResponseAt: tickets.firstResponseAt,
  resolvedAt: tickets.resolvedAt,
  rating: tickets.rating,
  orderId: tickets.orderId,
  creatorEmail: profiles.email,
  creatorName: profiles.fullName,
  storeId: stores.id,
  storeName: stores.name,
};

/**
 * The service desk queue (Addendum A §14): unresolved tickets, payout tickets first, then oldest
 * first. A ticket is overdue when nobody on the team has replied within the response target.
 */
export async function listQueue(filter: { status?: TicketStatus | "unresolved" | "all" | undefined; q?: string | undefined; overdue?: boolean | undefined }) {
  const hours = await getSetting("support.firstResponseHours");
  const dueBefore = new Date(Date.now() - hours * 3_600_000);
  const status = filter.status ?? "unresolved";
  const conditions: (SQL | undefined)[] = [
    status === "unresolved" ? ne(tickets.status, "resolved") : status === "all" ? undefined : eq(tickets.status, status),
    filter.q
      ? or(
          ilike(tickets.subject, `%${filter.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`),
          ilike(profiles.email, `%${filter.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`),
          /^(mv-?)?\d+$/i.test(filter.q) ? eq(tickets.number, Number(filter.q.replace(/\D/g, ""))) : undefined,
        )
      : undefined,
    filter.overdue ? and(isNull(tickets.firstResponseAt), lt(tickets.createdAt, dueBefore), ne(tickets.status, "resolved")) : undefined,
  ];
  const rows = await db
    .select(ticketRow)
    .from(tickets)
    .innerJoin(profiles, eq(tickets.creatorId, profiles.id))
    .leftJoin(stores, eq(stores.ownerId, profiles.id))
    .where(and(...conditions.filter(Boolean)))
    .orderBy(
      sql`case when ${tickets.status} = 'resolved' then 1 else 0 end`,
      sql`case when ${tickets.topic} = 'payout' then 0 else 1 end`,
      asc(tickets.createdAt),
    )
    .limit(200);
  return {
    targetHours: hours,
    tickets: rows.map((t) => ({ ...t, overdue: !t.firstResponseAt && t.status !== "resolved" && t.createdAt < dueBefore })),
  };
}

export async function getTicketForSupport(ticketId: string) {
  const [row] = await db
    .select({ ...ticketRow, creatorId: tickets.creatorId, ratedAt: tickets.ratedAt, storeSlug: stores.slug })
    .from(tickets)
    .innerJoin(profiles, eq(tickets.creatorId, profiles.id))
    .leftJoin(stores, eq(stores.ownerId, profiles.id))
    .where(eq(tickets.id, ticketId));
  if (!row) throw new HttpError(404, "Ticket not found", "not_found");
  const hours = await getSetting("support.firstResponseHours");
  const overdue = !row.firstResponseAt && row.status !== "resolved" && row.createdAt < new Date(Date.now() - hours * 3_600_000);
  return {
    ticket: { ...row, overdue },
    messages: await threadOf(ticketId),
    sale: row.orderId ? await saleSummary(row.orderId) : null,
    otherTickets: await db
      .select({ id: tickets.id, number: tickets.number, subject: tickets.subject, status: tickets.status })
      .from(tickets)
      .where(and(eq(tickets.creatorId, row.creatorId), ne(tickets.id, ticketId)))
      .orderBy(desc(tickets.createdAt))
      .limit(10),
  };
}

export async function supportReply(
  agent: { id: string; email: string },
  ticketId: string,
  body: string,
  status: Exclude<TicketStatus, "open">,
) {
  const [ticket] = await db.select().from(tickets).where(eq(tickets.id, ticketId));
  if (!ticket) throw new HttpError(404, "Ticket not found", "not_found");
  const now = new Date();
  const [updated] = await db.transaction(async (tx) => {
    await tx.insert(ticketMessages).values({ ticketId, author: "support", authorId: agent.id, authorEmail: agent.email, body });
    return tx
      .update(tickets)
      .set({
        status,
        lastMessageAt: now,
        firstResponseAt: ticket.firstResponseAt ?? now,
        resolvedAt: status === "resolved" ? (ticket.resolvedAt ?? now) : null,
      })
      .where(eq(tickets.id, ticketId))
      .returning();
  });

  const to = await creatorEmail(updated!);
  const emailSent = to
    ? await ticketEmail({
        to,
        ticket: updated!,
        heading: status === "resolved" ? "We've answered and closed your ticket" : `${env.brandName} support replied`,
        lines:
          status === "resolved"
            ? ["We think this is sorted. If it isn't, reply on the ticket and it opens again.", "When you have a moment, rate how we did. It takes one tap."]
            : status === "awaiting_creator"
              ? ["We need a little more from you to move this forward. Reply on the ticket when you can."]
              : ["We're working on it and will update you here."],
        quote: body,
        cta: status === "resolved" ? "View and rate" : "Reply on the ticket",
      })
    : false;
  return { emailSent };
}

/** Change status without a message, e.g. mark in progress or resolved. */
export async function setTicketStatus(ticketId: string, status: TicketStatus) {
  const [ticket] = await db.select().from(tickets).where(eq(tickets.id, ticketId));
  if (!ticket) throw new HttpError(404, "Ticket not found", "not_found");
  if (ticket.status === status) return;
  await db
    .update(tickets)
    .set({ status, resolvedAt: status === "resolved" ? new Date() : null })
    .where(eq(tickets.id, ticketId));
  if (status === "resolved") {
    const to = await creatorEmail(ticket);
    if (to) {
      await ticketEmail({
        to,
        ticket: { ...ticket, status },
        heading: "We've closed your ticket",
        lines: ["If something still isn't right, reply on the ticket and it opens again.", "When you have a moment, rate how we did."],
        cta: "View and rate",
      });
    }
  }
}

/**
 * Support metrics for the last 30 days (Addendum A §14), computed from stored timestamps.
 * Medians in minutes, so one slow ticket doesn't hide how most were handled.
 */
export async function supportMetrics() {
  const hours = await getSetting("support.firstResponseHours");
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [m] = await db
    .select({
      created: count(),
      answered: sql<number>`count(${tickets.firstResponseAt})`.mapWith(Number),
      withinTarget: sql<number>`count(*) filter (where ${tickets.firstResponseAt} - ${tickets.createdAt} <= ${`${hours} hours`}::interval)`.mapWith(Number),
      medianFirstResponseMin: sql<number | null>`percentile_cont(0.5) within group (order by extract(epoch from ${tickets.firstResponseAt} - ${tickets.createdAt}) / 60)`.mapWith((v) => (v === null ? null : Math.round(Number(v)))),
      medianResolutionMin: sql<number | null>`percentile_cont(0.5) within group (order by extract(epoch from ${tickets.resolvedAt} - ${tickets.createdAt}) / 60)`.mapWith((v) => (v === null ? null : Math.round(Number(v)))),
      averageRating: sql<number | null>`round(avg(${tickets.rating})::numeric, 1)`.mapWith((v) => (v === null ? null : Number(v))),
      ratings: sql<number>`count(${tickets.rating})`.mapWith(Number),
    })
    .from(tickets)
    .where(gte(tickets.createdAt, since));
  // Raw sql params go to postgres-js as-is, and it can't send a Date there: pass ISO text
  const dueBefore = new Date(Date.now() - hours * 3_600_000).toISOString();
  const [queue] = await db
    .select({
      unresolved: sql<number>`count(*) filter (where ${tickets.status} <> 'resolved')`.mapWith(Number),
      overdue: sql<number>`count(*) filter (where ${tickets.status} <> 'resolved' and ${tickets.firstResponseAt} is null and ${tickets.createdAt} < ${dueBefore}::timestamptz)`.mapWith(Number),
      overduePayout: sql<number>`count(*) filter (where ${tickets.status} <> 'resolved' and ${tickets.topic} = 'payout' and ${tickets.firstResponseAt} is null and ${tickets.createdAt} < ${dueBefore}::timestamptz)`.mapWith(Number),
    })
    .from(tickets);
  return { targetHours: hours, last30Days: m!, queue: queue! };
}
