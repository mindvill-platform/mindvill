import Link from "next/link";
import { getProPlan } from "@/lib/data";
import { longDate, nowMs } from "@/lib/dates";

/** On a course and its lessons once Pro has ended: what still works, and until when */
export async function CourseNotice() {
  const pro = await getProPlan();
  if (!pro || pro.active || !pro.courses.closeAt) return null;
  const { allowed, closeAt } = pro.courses;
  // While it's still open the banner above says so, but only when Pro is on sale. Admins don't need Pro.
  if (allowed && (pro.open || new Date(closeAt).getTime() < nowMs())) return null;
  return (
    <section role="status" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-accent/25 bg-accent/5 p-5">
      <div className="min-w-0 flex-1 basis-72">
        <p className="font-semibold">{allowed ? `Your courses close on ${longDate.format(new Date(closeAt))}` : "Your courses are closed"}</p>
        <p className="mt-1 text-sm text-dust">
          {allowed
            ? "Your Pro plan has ended. Until that day you can still add lessons and take new students."
            : "Your Pro plan has ended, so you can’t add or change lessons, or take new students. Your lessons are saved, and students who have the course keep it."}
        </p>
      </div>
      {pro.open && <Link href="/dashboard/pro" className="inline-flex h-10 items-center rounded-full bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark">Go Pro again</Link>}
    </section>
  );
}
