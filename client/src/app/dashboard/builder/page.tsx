import { PageWorking } from "@/components/ui/working";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { apiFetch, ApiError, type BuilderHome } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getProfile, getProPlan } from "@/lib/data";
import { longDate } from "@/lib/dates";
import { ArrowIcon, LayersIcon } from "@/components/dashboard/icons";
import { Alert } from "@/components/ui/alert";
import { DeleteChat } from "./delete-chat";
import { Chip } from "@/components/ui/chip";
import { Paused } from "./paused";
import { StartForm } from "./start-form";

export const metadata: Metadata = { title: "AI product builder" };

export default function BuilderPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <Suspense fallback={<PageWorking className="h-96" />}>
        <Builder />
      </Suspense>
    </div>
  );
}

async function Builder() {
  await getCurrentUser();
  let home: BuilderHome, name: string | undefined;
  try {
    const [builder, profile] = await Promise.all([apiFetch<BuilderHome>("/builder"), getProfile()]);
    home = builder;
    name = profile.fullName?.trim().split(/\s+/)[0];
  } catch (error) {
    console.error("[builder]", error);
    return <Alert>{error instanceof ApiError ? error.message : "We couldn't load the builder. Refresh the page to try again."}</Alert>;
  }

  return (
    <div className="space-y-10">
      <header className="animate-rise pt-4 text-center sm:pt-12">
        <h1 className="font-display text-[2rem] leading-tight sm:text-[2.6rem]">
          Good to see you{name && <>, <span className="text-dust">{name}</span></>}
        </h1>
        <p className="mx-auto mt-3 max-w-md text-dust">
          {home.allowed ? "Tell me what you know. I’ll plan the product, write it, and get its price and store page ready." : "An AI that plans a product with you, writes it, and gets its price and store page ready."}
        </p>
        {home.chats.length > 0 && (
          <a href="#in-progress" className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg border border-sand bg-paper px-3.5 text-sm font-medium hover:border-ink/25">
            <LayersIcon width={16} height={16} className="text-accent" /> {home.chats.length} in progress
          </a>
        )}
      </header>

      {!home.allowed ? (
        <ProPitch open={home.open} />
      ) : !home.open ? (
        <p className="rounded-2xl border border-dashed border-sand p-6 text-center text-dust">The builder isn&apos;t switched on yet. Check back soon.</p>
      ) : (
        <>
          {home.paused ? <Paused access={home} /> : <StartForm />}
          <div className="mx-auto !mt-6 max-w-2xl space-y-1 text-center text-xs text-dust">
            <p>
              {home.today && <>Today: {home.today.usedPercent}% of your daily AI limit used. </>}
              This month: {home.usedPercent}% used, starts again on {longDate.format(new Date(home.resetsAt))}.
            </p>
            <p>The builder is for making products to sell. What you type goes to our AI provider, OpenAI, so leave out passwords and customers&apos; details.</p>
          </div>
        </>
      )}

      {home.chats.length > 0 && (
        <section id="in-progress" className="scroll-mt-6">
          <h2 className="mb-3 text-lg font-semibold">Your products in progress</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {home.chats.map((chat) => (
              <li key={chat.id} className="group relative flex items-start rounded-2xl border border-sand bg-paper hover:border-ink/20">
                <div className="min-w-0 flex-1 p-4 pr-0">
                  {chat.productId ? <Chip tone="good">In your store</Chip> : chat.sections ? <Chip tone="active">{`${chat.sections} ${chat.sections === 1 ? "section" : "sections"}`}</Chip> : <Chip tone="idle">Just an idea so far</Chip>}
                  <Link href={`/dashboard/builder/${chat.id}`} className="mt-2.5 block truncate font-medium after:absolute after:inset-0 after:rounded-2xl">{chat.title}</Link>
                  <span className="text-sm text-dust">{longDate.format(new Date(chat.updatedAt))}</span>
                </div>
                <div className="relative z-10"><DeleteChat id={chat.id} title={chat.title} /></div>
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
    ["Say it in your own words", "“Invoice and contract templates for freelance designers in Lagos.” Or: “I'm a nurse. What can I sell?”"],
    ["Watch it get written", "Templates, checklists, planners and guides, with examples in naira and pages to fill in. Ask for changes the way you'd text a friend."],
    ["Put it in your store", "It arrives as a draft with its file, cover, description and price. You read it, add your own touch and publish."],
  ];
  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-cream/10 bg-forest p-6 text-cream sm:p-9">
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
