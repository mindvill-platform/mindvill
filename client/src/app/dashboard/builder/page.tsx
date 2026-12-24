import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { apiFetch, ApiError, type BuilderHome } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getProPlan } from "@/lib/data";
import { longDate } from "@/lib/dates";
import { ArrowIcon, SparkIcon } from "@/components/dashboard/icons";
import { Alert } from "@/components/ui/alert";
import { DeleteChat } from "./delete-chat";
import { StartForm } from "./start-form";

export const metadata: Metadata = { title: "AI product builder" };

export default function BuilderPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[1.75rem] bg-sand/60" />}>
        <Builder />
      </Suspense>
    </div>
  );
}

async function Builder() {
  await getCurrentUser();
  let home: BuilderHome;
  try {
    home = await apiFetch<BuilderHome>("/builder");
  } catch (error) {
    console.error("[builder]", error);
    return <Alert>{error instanceof ApiError ? error.message : "We couldn't load the builder. Refresh the page to try again."}</Alert>;
  }

  return (
    <div className="space-y-10">
      <header className="pt-2 sm:pt-8">
        <SparkIcon className="text-accent" width={30} height={30} />
        <h1 className="font-display mt-3 text-[2.4rem] font-medium leading-[1.05] tracking-tight sm:text-5xl">What do you want to sell?</h1>
        <p className="mt-3 max-w-xl text-dust">
          Describe a guide, workbook, planner or template pack. The AI plans it, writes it and prepares the price and store page. No idea yet? Ask for some.
        </p>
      </header>

      {!home.allowed ? (
        <ProPitch open={home.open} />
      ) : !home.open ? (
        <p className="rounded-[1.5rem] border border-dashed border-sand p-6 text-dust">The builder isn&apos;t switched on yet. Check back soon.</p>
      ) : (
        <>
          <StartForm />
          <p className="!mt-3 text-xs text-dust">
            {home.usedPercent}% of this month&apos;s AI allowance used. It resets on {longDate.format(new Date(home.resetsAt))}. What you type goes to our AI provider, Anthropic, so leave out passwords and customers&apos; details.
          </p>
        </>
      )}

      {home.chats.length > 0 && (
        <section>
          <h2 className="font-display mb-3 text-2xl font-medium">Your products in progress</h2>
          <ul className="divide-y divide-sand overflow-hidden rounded-[1.5rem] border border-sand bg-paper">
            {home.chats.map((chat) => (
              <li key={chat.id} className="flex items-center hover:bg-sand/30">
                <Link href={`/dashboard/builder/${chat.id}`} className="min-w-0 flex-1 py-4 pl-5">
                  <span className="block truncate font-medium">{chat.title}</span>
                  <span className="text-sm text-dust">
                    {chat.productId ? "In your store" : chat.sections ? `${chat.sections} ${chat.sections === 1 ? "section" : "sections"}` : "Just an idea so far"} · {longDate.format(new Date(chat.updatedAt))}
                  </span>
                </Link>
                <DeleteChat id={chat.id} title={chat.title} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** For creators who aren't on Pro: what it does, with nothing to type into yet */
async function ProPitch({ open }: { open: boolean }) {
  const pro = await getProPlan();
  const steps = [
    ["Say it in your own words", "“A guide for starting a small chops business in Ibadan with ₦50,000.” Or: “I'm a nurse. What can I sell?”"],
    ["Watch it get written", "A cover, chapters, worked examples in naira, checklists and pages to fill in. Ask for changes the way you'd text a friend."],
    ["Put it in your store", "It arrives as a draft with its PDF, cover, description and price. You read it, add your own touch and publish."],
  ];
  return (
    <section className="rounded-[1.75rem] bg-forest p-6 text-cream sm:p-9">
      <ol className="space-y-6">
        {steps.map(([title, text], i) => (
          <li key={title} className="flex gap-4">
            <span className="font-display w-6 shrink-0 text-2xl leading-none text-accent-light">{i + 1}</span>
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="mt-1 block text-sm text-cream/75">{text}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-cream/15 pt-6">
        <Link href="/dashboard/pro" className="inline-flex h-11 items-center gap-2 rounded-full bg-cream px-5 text-sm font-semibold text-forest hover:bg-white">
          {pro?.open ? "Go Pro to use it" : "See what's in Pro"} <ArrowIcon width={16} height={16} />
        </Link>
        {(!pro?.open || !open) && <p className="text-sm text-cream/75">Coming soon with Pro.</p>}
      </div>
    </section>
  );
}
