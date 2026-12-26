import type { TicketStatus, TicketTopic } from "./api";
import type { ChipTone } from "@/components/ui/chip";

export const ticketRef = (n: number) => `MV-${n}`;

export const STATUS: Record<TicketStatus, { label: string; tone: ChipTone }> = {
  open: { label: "Open", tone: "sent" },
  in_progress: { label: "In progress", tone: "active" },
  awaiting_creator: { label: "Awaiting you", tone: "waiting" },
  resolved: { label: "Resolved", tone: "good" },
};

/** The same status, worded for the support team ("Awaiting creator" rather than "Awaiting you") */
export const STAFF_STATUS: Record<TicketStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  awaiting_creator: "Awaiting creator",
  resolved: "Resolved",
};

export const TOPICS: { value: TicketTopic; label: string; hint: string }[] = [
  { value: "payout", label: "Payout or money", hint: "A payment that hasn't arrived, the wrong amount, bank details" },
  { value: "sale", label: "A sale or a buyer", hint: "A buyer can't download, wants a refund, paid but has no access" },
  { value: "product", label: "A product or upload", hint: "Uploading files, publishing, a product that was taken down" },
  { value: "account", label: "My account or store", hint: "Logging in, my store link, a hold on my store" },
  { value: "other", label: "Something else", hint: "Ideas, questions, anything not listed" },
];
export const topicLabel = (t: TicketTopic) => TOPICS.find((x) => x.value === t)?.label ?? t;

export const supportDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Lagos",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** 135 → "2 h 15 min", 45 → "45 min", 3000 → "2 d 2 h" */
export function formatMinutes(min: number | null | undefined): string {
  if (min === null || min === undefined) return "No data yet";
  if (min < 60) return `${min} min`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`;
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  return `${d} d${h ? ` ${h} h` : ""}`;
}
