// Calendar dates as Nigerians read them: a "2026-03-05" in a form means that day in Lagos (UTC+1, no DST).
const LAGOS = 3_600_000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Start of a Lagos calendar day, or null if the text isn't a real date. */
export function lagosDayStart(day: string): Date | null {
  if (!DAY.test(day)) return null;
  const d = new Date(`${day}T00:00:00+01:00`);
  if (Number.isNaN(d.getTime())) return null;
  // Reject 2026-02-31 and friends, which Date quietly rolls over
  return new Date(d.getTime() + LAGOS).toISOString().slice(0, 10) === day ? d : null;
}

/** 31 January + 1 month is 28 (or 29) February, not 3 March. */
export function addMonths(from: Date, months: number): Date {
  const d = new Date(from);
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(from.getUTCDate(), lastDay));
  return d;
}

/** The day it is in Lagos, from midnight to midnight */
export function lagosDay(now = new Date()) {
  const start = Math.floor((now.getTime() + LAGOS) / 86_400_000) * 86_400_000 - LAGOS;
  return { start: new Date(start), end: new Date(start + 86_400_000) };
}

/** The calendar month it is in Lagos */
export function lagosMonth(now = new Date()) {
  const lagos = new Date(now.getTime() + LAGOS);
  const at = (month: number) => new Date(Date.UTC(lagos.getUTCFullYear(), month, 1) - LAGOS);
  return { start: at(lagos.getUTCMonth()), end: at(lagos.getUTCMonth() + 1) };
}

/** The month of Pro that's running now: a payment on the 20th runs from the 20th to the 20th */
export function proMonth(proUntil: Date, now = new Date()) {
  let back = 1;
  while (addMonths(proUntil, -back) > now) back++;
  return { start: addMonths(proUntil, -back), end: addMonths(proUntil, 1 - back) };
}
