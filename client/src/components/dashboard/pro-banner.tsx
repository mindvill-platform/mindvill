import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getProPlan } from "@/lib/data";
import { longDate, nowMs } from "@/lib/dates";

const WEEK = 7 * 86_400_000;

/** Pro doesn't renew by itself, so say so in its last week and for a week after it ends. */
export async function ProBanner() {
  await getCurrentUser();
  const pro = await getProPlan();
  if (!pro?.open || !pro.until) return null;
  const left = new Date(pro.until).getTime() - nowMs();
  if (Math.abs(left) > WEEK) return null;
  return (
    <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[1.5rem] border border-accent/25 bg-accent/5 p-5">
      <p>
        {pro.active ? "Your Pro plan ends on " : "Your Pro plan ended on "}
        <strong className="font-semibold">{longDate.format(new Date(pro.until))}</strong>.
      </p>
      <Link href="/dashboard/pro" className="inline-flex h-10 items-center rounded-full bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark">
        {pro.active ? "Add more time" : "Go Pro again"}
      </Link>
    </div>
  );
}
