"use client";

import { useSyncExternalStore } from "react";
import { nowMs } from "@/lib/dates";

const LAGOS = "Africa/Lagos";
const never = () => () => {};
/** The time zone of this phone or laptop. Lagos until we know. */
export const useZone = () => useSyncExternalStore(never, () => Intl.DateTimeFormat().resolvedOptions().timeZone || LAGOS, () => LAGOS);

export const inZone = (iso: string, zone: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-NG", { timeZone: zone, hour12: true, ...options }).format(new Date(iso));

function since(iso: string) {
  const minutes = Math.floor((nowMs() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} hr ago`;
  if (minutes < 10_080) return `${Math.floor(minutes / 1440)} ${minutes < 2880 ? "day" : "days"} ago`;
  return null;
}

/** "5 min ago", then the date after a week */
export function Ago({ at }: { at: string }) {
  const zone = useZone();
  return <time dateTime={at} title={inZone(at, zone, { dateStyle: "medium", timeStyle: "short" })} suppressHydrationWarning>{since(at) ?? inZone(at, zone, { day: "numeric", month: "short", year: "numeric" })}</time>;
}
