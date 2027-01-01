import type { LiveEvent } from "./community";

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, "");
const details = (e: LiveEvent, page: string) => [e.description, e.link && `Join here: ${e.link}`, page].filter(Boolean).join("\n\n");

export const googleCalendar = (e: LiveEvent, page: string) =>
  `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${stamp(e.startsAt)}/${stamp(e.endsAt)}`, details: details(e, page), ...(e.link ? { location: e.link } : {}), ...(e.weekly ? { recur: "RRULE:FREQ=WEEKLY" } : {}) })}`;

const clean = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
const encoder = new TextEncoder();
/** Lines longer than 75 bytes have to be folded */
function fold(line: string) {
  const out: string[] = [];
  let now = "", size = 0;
  for (const c of line) {
    const n = encoder.encode(c).length;
    if (size + n > 73) { out.push(now); now = " "; size = 1; }
    now += c;
    size += n;
  }
  return [...out, now].join("\r\n");
}

/** A file that iPhone, Outlook and most phones open as a calendar event, with a reminder an hour before */
export const calendarFile = (e: LiveEvent, page: string, now: Date) =>
  ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Mindvill//Community//EN", "BEGIN:VEVENT", `UID:${e.id}@mindvill.com`, `DTSTAMP:${stamp(now.toISOString())}`, `DTSTART:${stamp(e.startsAt)}`, `DTEND:${stamp(e.endsAt)}`,
    ...(e.weekly ? ["RRULE:FREQ=WEEKLY"] : []), `SUMMARY:${clean(e.title)}`, `DESCRIPTION:${clean(details(e, page))}`, ...(e.link ? [`LOCATION:${clean(e.link)}`] : []), `URL:${page}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${clean(e.title)}`, "TRIGGER:-PT1H", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].map(fold).join("\r\n");
