// A plain GET form: the browser downloads the CSV from the route below, so it works on any phone.
const ERRORS: Record<string, string> = {
  dates: "Check the dates: the end can't be before the start, and choose a year or less.",
  failed: "The statement couldn't be made. Please try again.",
};

function lagosToday() {
  return new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);
}

export function StatementForm({ error }: { error?: string | undefined }) {
  const today = lagosToday();
  const monthStart = `${today.slice(0, 8)}01`;
  const input = "h-10 w-full rounded-xl border border-sand bg-white px-3 text-sm focus:outline-2 focus:outline-accent";
  return (
    <form action="/dashboard/payouts/statement" method="get" className="mt-4 space-y-3">
      {error && <p role="alert" className="rounded-xl bg-clay/10 p-3 text-sm text-clay">{ERRORS[error] ?? ERRORS.failed}</p>}
      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1 text-sm">
          <span className="font-medium">From</span>
          <input type="date" name="from" defaultValue={monthStart} max={today} required className={input} />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">To</span>
          <input type="date" name="to" defaultValue={today} max={today} required className={input} />
        </label>
      </div>
      <button type="submit" className="inline-flex h-11 items-center justify-center rounded-full bg-forest px-5 text-sm font-semibold text-cream hover:bg-forest-soft">
        Download statement (CSV)
      </button>
    </form>
  );
}
