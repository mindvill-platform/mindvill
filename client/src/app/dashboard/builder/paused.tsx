import Link from "next/link";
import type { BuilderHome } from "@/lib/api";
import { longDate } from "@/lib/dates";

/** In place of the message box, once today's or this month's AI is used up */
export function Paused({ access }: { access: Pick<BuilderHome, "paused" | "resetsAt" | "lastMonth"> }) {
  const date = longDate.format(new Date(access.resetsAt));
  return (
    <div role="status" className="mx-auto w-full max-w-2xl shrink-0 rounded-2xl border border-sand bg-paper p-5 text-center">
      {access.paused === "day" ? (
        <>
          <p className="font-semibold">That&apos;s today&apos;s AI used up</p>
          <p className="mt-1 text-sm text-dust">It opens again at midnight, Lagos time. Everything you made is saved, and an unfinished product carries on from where it stopped.</p>
        </>
      ) : (
        <>
          <p className="font-semibold">That&apos;s this month&apos;s AI used up</p>
          <p className="mt-1 text-sm text-dust">
            {access.lastMonth ? (
              <>It starts again with your next month of <Link href="/dashboard/pro" className="font-semibold text-accent">Pro</Link>, from {date}.</>
            ) : (
              <>It starts again on {date}.</>
            )}{" "}
            Everything you made is saved, and you can still download it or put it in your store.
          </p>
        </>
      )}
    </div>
  );
}
