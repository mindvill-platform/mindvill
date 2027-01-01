"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { cancelEventAction, goingAction, saveEventAction } from "@/app/community/actions";
import { CalendarIcon, CheckIcon, PencilIcon, PlusIcon, TrashIcon } from "@/components/dashboard/icons";
import { LinkedText } from "@/components/storefront/linked-text";
import { Menu, menuItem } from "@/components/ui/menu";
import { Confirm, Sheet } from "@/components/ui/sheet";
import type { LiveEvent } from "@/lib/community";
import { nowMs } from "@/lib/dates";
import { googleCalendar } from "@/lib/event-links";
import { card, input, primary, problem, secondary, small } from "@/lib/looks";
import { siteUrl } from "@/lib/site";
import { useAct } from "@/lib/use-act";
import type { Room } from "./room";
import { inZone, useZone } from "./time";

const time = (iso: string, zone: string) => inZone(iso, zone, { hour: "numeric", minute: "2-digit" });
const isOn = (e: LiveEvent) => Date.parse(e.startsAt) <= nowMs() && nowMs() < Date.parse(e.endsAt);

function DateBox({ at, zone }: { at: string; zone: string }) {
  return (
    <span aria-hidden="true" suppressHydrationWarning className="grid h-16 w-14 shrink-0 grid-rows-[1.35rem_1fr] overflow-hidden rounded-xl border border-sand text-center">
      <span className="bg-brand text-xs font-bold leading-[1.35rem] text-white">{inZone(at, zone, { month: "short" })}</span>
      <span className="tabular self-center text-2xl font-semibold leading-none">{inZone(at, zone, { day: "numeric" })}</span>
    </span>
  );
}

/** The next one, on the feed */
export function EventTeaser({ slug, event: e }: { slug: string; event: LiveEvent }) {
  const zone = useZone();
  return (
    <Link href={`/community/${slug}/events`} className={`${card} flex items-center gap-4 p-4 hover:border-accent/50`}>
      <DateBox at={e.startsAt} zone={zone} />
      <span className="min-w-0"><span className="block text-sm font-semibold text-accent" suppressHydrationWarning>{isOn(e) ? "On now" : "Next event"}</span><span className="line-clamp-2 font-semibold leading-snug">{e.title}</span><span className="text-sm text-dust" suppressHydrationWarning>{inZone(e.startsAt, zone, { weekday: "long", hour: "numeric", minute: "2-digit" })}</span></span>
    </Link>
  );
}

export function Events({ room, upcoming, past }: { room: Room; upcoming: LiveEvent[]; past: LiveEvent[] }) {
  const zone = useZone();
  const [open, setOpen] = useState(false);
  const canAdd = room.staff && !room.readOnly;
  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Events</h1>
          <p className="mt-1 text-sm text-dust" suppressHydrationWarning>Times are in {zone === "Africa/Lagos" ? "Lagos time" : `your time (${zone.split("/").at(-1)!.replace(/_/g, " ")})`}</p>
        </div>
        {canAdd && <button type="button" onClick={() => setOpen(true)} className={primary}><PlusIcon width={17} height={17} /> New event</button>}
      </div>
      {upcoming.length ? <ul className="mt-6 space-y-4">{upcoming.map((e) => <li key={e.id}><EventCard room={room} event={e} zone={zone} /></li>)}</ul> : (
        <div className="mt-6 rounded-2xl border border-dashed border-sand p-10 text-center">
          <CalendarIcon width={28} height={28} className="mx-auto text-accent" />
          <p className="mt-3 font-semibold">Nothing coming up</p>
          <p className="mt-1 text-dust">{canAdd ? "Try a weekly question hour on Google Meet. Members get a reminder a day before and an hour before." : "Live sessions show here when they’re planned."}</p>
        </div>
      )}
      {past.length > 0 && (
        <section className="mt-10">
          <h2 className="font-semibold">Past events</h2>
          <ul className="mt-3 divide-y divide-sand">{past.map((e) => <li key={e.id} className="flex justify-between gap-4 py-3 text-dust"><span className="min-w-0 truncate">{e.title}</span><span className="shrink-0" suppressHydrationWarning>{inZone(e.startsAt, zone, { day: "numeric", month: "short" })}</span></li>)}</ul>
        </section>
      )}
      {open && <EventForm room={room} zone={zone} onClose={() => setOpen(false)} />}
    </div>
  );
}

function EventCard({ room, event: e, zone }: { room: Room; event: LiveEvent; zone: string }) {
  const [open, setOpen] = useState<"edit" | "cancel" | "calendar" | null>(null);
  const { pending, error, setError, run } = useAct();
  const close = () => { setError(null); setOpen(null); };
  return (
    <article className={`${card} p-5`}>
      <div className="flex items-start gap-4">
        <DateBox at={e.startsAt} zone={zone} />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{e.title}</h2>
          <p className="mt-0.5 text-dust" suppressHydrationWarning>{inZone(e.startsAt, zone, { weekday: "long" })}, {time(e.startsAt, zone)} to {time(e.endsAt, zone)}{e.weekly && ". Every week"}</p>
          {e.going > 0 && <p className="mt-0.5 text-sm text-dust">{e.going} going</p>}
        </div>
        {room.staff && (
          <Menu label={`Options for ${e.title}`}>
            {!room.readOnly && <button type="button" className={menuItem} onClick={() => setOpen("edit")}><PencilIcon width={16} height={16} /> Edit</button>}
            <button type="button" className={`${menuItem} text-clay`} onClick={() => setOpen("cancel")}><TrashIcon width={16} height={16} /> Cancel event</button>
          </Menu>
        )}
      </div>
      {e.description && <LinkedText text={e.description} className="mt-4 leading-relaxed" />}
      {error && !open && <p role="alert" className={`${problem} mt-4`}>{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {e.link && <a href={e.link} target="_blank" rel="noreferrer" className={primary}><span suppressHydrationWarning>{isOn(e) ? "Join now" : "Meeting link"}</span></a>}
        {!room.readOnly && <button type="button" disabled={pending} aria-pressed={e.imGoing} onClick={() => run(() => goingAction(room.slug, e.id, !e.imGoing))} className={`${secondary} ${e.imGoing ? "border-leaf! text-leaf!" : ""}`}>{e.imGoing ? <><CheckIcon width={17} height={17} /> You’re going</> : "I’m going"}</button>}
        <button type="button" onClick={() => setOpen("calendar")} className={secondary}><CalendarIcon width={17} height={17} /> Add to calendar</button>
      </div>
      {e.imGoing && <p className="mt-3 text-sm text-dust">We’ll remind you a day before and an hour before.</p>}
      {open === "calendar" && (
        <Sheet title="Which calendar?" onClose={close}>
          <div className="grid gap-2">
            <a href={googleCalendar(e, `${siteUrl()}/community/${room.slug}/events`)} target="_blank" rel="noreferrer" onClick={close} className={secondary}>Google Calendar</a>
            <a href={`/community/${room.slug}/events/${e.id}/calendar.ics`} download className={secondary}>iPhone, Outlook or another</a>
          </div>
        </Sheet>
      )}
      {open === "edit" && <EventForm room={room} zone={zone} event={e} onClose={close} />}
      {open === "cancel" && <Confirm title={`Cancel “${e.title}”?`} text={`${e.weekly ? "This cancels every week from now on. " : ""}People who said they’re going will be told.`} action="Cancel event" pending={pending} error={error} onYes={() => run(() => cancelEventAction(room.slug, e.id), close)} onClose={close} />}
    </article>
  );
}

const LENGTHS = [30, 45, 60, 90, 120, 180];
const lengthText = (m: number) => (m < 60 ? `${m} minutes` : m % 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m / 60} ${m === 60 ? "hour" : "hours"}`);
const two = (n: number) => String(n).padStart(2, "0");

function EventForm({ room, zone, event, onClose }: { room: Room; zone: string; event?: LiveEvent; onClose: () => void }) {
  // What the date and time boxes hold is this phone's own time
  const [start] = useState(() => new Date(event ? event.startsAt : nowMs() + 86_400_000));
  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [link, setLink] = useState(event?.link ?? "");
  const [date, setDate] = useState(`${start.getFullYear()}-${two(start.getMonth() + 1)}-${two(start.getDate())}`);
  const [at, setAt] = useState(event ? `${two(start.getHours())}:${two(start.getMinutes())}` : "19:00");
  const before = event ? Math.round((Date.parse(event.endsAt) - Date.parse(event.startsAt)) / 60_000) : 60;
  const [minutes, setMinutes] = useState(before);
  const [weekly, setWeekly] = useState(event?.weekly ?? false);
  const { pending, error, fields, run } = useAct();
  const wrong = (field: string) => fields[field]?.[0] && <span role="alert" className="block text-sm font-normal text-clay">{fields[field][0]}</span>;
  function submit(e: FormEvent) {
    e.preventDefault();
    const from = new Date(`${date}T${at}`);
    const ok = !Number.isNaN(from.getTime());
    run(() => saveEventAction(room.slug, event?.id ?? null, { title, description, link, weekly, startsAt: ok ? from.toISOString() : "", endsAt: ok ? new Date(from.getTime() + minutes * 60_000).toISOString() : "" }), onClose);
  }
  const label = "block space-y-1.5 text-sm font-semibold";
  return (
    <Sheet title={event ? "Edit event" : "New event"} onClose={onClose}>
      <form noValidate onSubmit={submit} className="space-y-4">
        <label className={label}>Name<input autoFocus value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Question hour" aria-invalid={Boolean(fields.title) || undefined} className={`${input} font-normal`} />{wrong("title")}</label>
        <div className="grid grid-cols-2 gap-3">
          <label className={label}>Day<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${input} min-w-0 font-normal`} /></label>
          <label className={label}>Starts<input type="time" value={at} onChange={(e) => setAt(e.target.value)} className={`${input} min-w-0 font-normal`} /></label>
        </div>
        <p className="text-sm text-dust">{zone === "Africa/Lagos" ? "Lagos time." : `Your time (${zone.replace(/_/g, " ")}).`} Members see it in their own time.</p>
        {wrong("startsAt") || wrong("endsAt")}
        <label className={label}>How long
          <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className={`${input} font-normal`}>{[...new Set([...LENGTHS, before])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{lengthText(m)}</option>)}</select>
        </label>
        <label className={label}>Meeting link <span className="font-normal text-dust">(you can add it later)</span><input inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://meet.google.com/…" aria-invalid={Boolean(fields.link) || undefined} className={`${input} font-normal`} />{wrong("link")}</label>
        <label className={label}>What it’s about <span className="font-normal text-dust">(optional)</span><textarea rows={3} maxLength={3000} value={description} onChange={(e) => setDescription(e.target.value)} className={`${input} font-normal`} />{wrong("description")}</label>
        <label className="flex min-h-10 items-center gap-3 font-medium"><input type="checkbox" checked={weekly} onChange={(e) => setWeekly(e.target.checked)} className="h-4 w-4 accent-forest" /> Repeat every week</label>
        {error && !Object.keys(fields).length && <p role="alert" className={problem}>{error}</p>}
        <div className="flex gap-2"><button type="submit" disabled={pending} className={primary}>{pending ? "Saving…" : event ? "Save" : "Add event"}</button><button type="button" onClick={onClose} className={`${small} h-11`}>Cancel</button></div>
      </form>
    </Sheet>
  );
}
