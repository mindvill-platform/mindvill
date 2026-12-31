const WEEK = 7 * 86_400_000;

/** When an event next happens: the one running now, or the next. One that has passed for good keeps its own time. Lagos has no clock changes, so a week is always the same length. */
export function nextTime(event: { startsAt: Date; endsAt: Date; weekly: boolean }, now = new Date()) {
  const behind = now.getTime() - event.endsAt.getTime();
  const weeks = event.weekly && behind >= 0 ? Math.floor(behind / WEEK) + 1 : 0;
  return { startsAt: new Date(event.startsAt.getTime() + weeks * WEEK), endsAt: new Date(event.endsAt.getTime() + weeks * WEEK) };
}
