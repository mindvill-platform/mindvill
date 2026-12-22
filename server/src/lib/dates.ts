// Calendar dates as Nigerians read them: a "2026-03-05" in a form means that day in Lagos (UTC+1, no DST).
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Start of a Lagos calendar day, or null if the text isn't a real date. */
export function lagosDayStart(day: string): Date | null {
  if (!DAY.test(day)) return null;
  const d = new Date(`${day}T00:00:00+01:00`);
  if (Number.isNaN(d.getTime())) return null;
  // Reject 2026-02-31 and friends, which Date quietly rolls over
  return new Date(d.getTime() + 3_600_000).toISOString().slice(0, 10) === day ? d : null;
}
