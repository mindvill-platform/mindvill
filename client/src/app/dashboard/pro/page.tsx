import { PageWorking } from "@/components/ui/working";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Recheck } from "@/app/checkout/complete/recheck";
import { apiFetch } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { brand } from "@/lib/brand";
import { getMyStore, getProPlan } from "@/lib/data";
import { longDate, nowMs } from "@/lib/dates";
import { formatAmount } from "@/lib/money";
import { PaidReload } from "./paid-reload";
import { ProForm } from "./pro-form";

export const metadata: Metadata = { title: "Pro" };

// What Pro gives. Creators pay because of this list, so a feature is ready only once it's live.
const included = (builder: boolean): { title: string; text: string; ready: boolean; href?: string }[] => [
  { title: "Online courses", text: "Teach with modules, pages, video, files and quizzes. Make a course free, sell it, or keep it for your community. If you stop paying, students keep what they have.", ready: true, href: "/dashboard/courses" },
  { title: brand.ai, text: "Describe who you want to help. It finds the idea, writes the product and puts it in your store. There's a limit on how much it writes each day and each month.", ready: builder, href: "/dashboard/builder" },
  { title: "Your own community", text: "A place for your buyers to talk, take your courses and join live events. Free to join, or it comes with what you sell. If you stop paying, members can still read everything.", ready: true, href: "/dashboard/community" },
];

export default function ProPage({ searchParams }: PageProps<"/dashboard/pro">) {
  return (
    <div className="space-y-6">
      <h1 className="font-display text-[1.9rem] font-medium leading-tight tracking-tight sm:text-[2.2rem]">{brand.name} Pro</h1>
      <Suspense fallback={<PageWorking className="h-96" />}>
        <Plan searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type State = "paid" | "pending" | "failed" | "refunded" | "unknown";

async function Plan({ searchParams }: Pick<PageProps<"/dashboard/pro">, "searchParams">) {
  await getCurrentUser();
  const { reference, paid } = await searchParams;
  let state: State | null = null;
  if (typeof reference === "string") {
    state = await apiFetch<{ state: State }>("/pro/confirm", { method: "POST", body: JSON.stringify({ reference }) }).then(
      (r) => r.state,
      (error) => {
        console.error("[pro] Couldn't confirm the payment:", error);
        return "pending" as const;
      },
    );
  }
  if (state === "paid") return <PaidReload />;
  const [pro, store] = await Promise.all([getProPlan(), getMyStore()]);
  if (!pro) return <p className="rounded-2xl border border-dashed border-sand p-8 text-center text-dust">We couldn&apos;t load your plan. Refresh the page to try again.</p>;

  // The link alone proves nothing, so only say it when a payment really just came in
  const justPaid = paid === "1" && pro.active && pro.payments.some((p) => p.status === "paid" && nowMs() - new Date(p.paidAt).getTime() < 3_600_000);

  const comingSoon = !pro.active && !pro.open;

  return (
    <>
      {justPaid && <p role="status" className="rounded-2xl bg-leaf/10 p-5 font-semibold text-leaf">Payment received. We&apos;ve emailed your receipt.</p>}
      {state === "failed" && <p role="alert" className="rounded-2xl bg-clay/10 p-5 text-clay">The payment didn&apos;t go through. You can try again below.</p>}
      {state === "pending" && (
        <div role="status" className="rounded-2xl border border-sand bg-paper p-5">
          <p className="font-semibold">We&apos;re confirming your payment</p>
          <p className="mt-1 text-sm text-dust">Bank transfers can take a few minutes. This page checks again by itself. Please don&apos;t pay twice.</p>
          <Recheck className="bg-brand text-white hover:bg-brand-dark" />
        </div>
      )}

      <section className="rounded-2xl border border-cream/10 bg-forest p-6 text-cream sm:p-9">
        {pro.active && pro.until ? (
          <>
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-accent-light">You&apos;re on Pro</p>
            <p className="font-display mt-3 text-3xl font-medium sm:text-4xl">Until {longDate.format(new Date(pro.until))}</p>
          </>
        ) : (
          <>
            {comingSoon && <p className="mb-3 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-accent-light">Coming soon</p>}
            <p className="font-display max-w-xl text-3xl font-medium leading-tight sm:text-4xl">Don&apos;t know what to sell? Start here.</p>
          </>
        )}
        <ul className="mt-6 grid gap-5 sm:grid-cols-2">
          {included(pro.builder).map((item) => (
            <li key={item.title}>
              <p className="font-semibold">
                {item.title}
                {!item.ready && !comingSoon && <span className="ml-2 rounded-full bg-cream/15 px-2 py-0.5 text-xs font-medium">Coming soon</span>}
              </p>
              <p className="mt-1 text-sm text-cream/75">{item.text}</p>
              {pro.active && item.ready && item.href && (
                <Link href={item.href} className="mt-2 inline-block text-sm font-semibold text-accent-light hover:text-cream">
                  Open it →
                </Link>
              )}
            </li>
          ))}
        </ul>
      </section>

      {state !== "pending" && (
        <section className="rounded-2xl border border-sand bg-paper p-5 sm:p-6">
          <h2 className="font-display mb-4 text-2xl font-medium">{pro.active ? "Add more time" : comingSoon ? "We're still building it" : "Go Pro"}</h2>
          {comingSoon ? (
            <p className="text-dust">There&apos;s nothing to pay yet. When Pro opens, the price will show here. Selling on {brand.name} works the same without it.</p>
          ) : !pro.open ? (
            <p className="text-dust">Pro isn&apos;t on sale right now.</p>
          ) : !store ? (
            <p className="text-dust"><Link href="/dashboard/store/new" className="font-semibold text-accent">Create your store</Link> first. It&apos;s free.</p>
          ) : (
            <ProForm prices={pro.prices} active={pro.active} />
          )}
        </section>
      )}

      {pro.payments.length > 0 && (
        <section>
          <h2 className="font-display mb-3 text-2xl font-medium">Your payments</h2>
          <ul className="divide-y divide-sand overflow-hidden rounded-2xl border border-sand bg-paper">
            {pro.payments.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-3 p-4 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold">One {p.period} of Pro{p.status === "refunded" && " (refunded)"}</p>
                  <p className="text-dust">{longDate.format(new Date(p.paidAt))}</p>
                  <p className="mt-0.5 break-all font-mono text-xs text-dust">{p.reference}</p>
                </div>
                <p className="shrink-0 font-semibold">{formatAmount(p.amount)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
