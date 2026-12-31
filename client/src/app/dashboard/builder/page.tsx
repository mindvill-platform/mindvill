import { PageWorking } from "@/components/ui/working";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { apiFetch, ApiError, type BuilderHome } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getMyStore, getProfile, getProPlan } from "@/lib/data";
import { brand } from "@/lib/brand";
import { nowMs } from "@/lib/dates";
import { greeting } from "@/lib/lagos";
import { ArrowIcon, BulbIcon } from "@/components/dashboard/icons";
import { LogoMark } from "@/components/marketing/logo";
import { Alert } from "@/components/ui/alert";
import { ChatBar } from "./chat-bar";
import { Paused } from "./paused";
import { StartForm } from "./start-form";
import { UsagePill } from "./usage-pill";

export const metadata: Metadata = { title: brand.ai };

export default function BuilderPage() {
  return (
    <Suspense fallback={<PageWorking className="h-[70dvh]" />}>
      <Builder />
    </Suspense>
  );
}

async function Builder() {
  await getCurrentUser();
  let home: BuilderHome, name: string | undefined, storeName: string | null;
  try {
    const [builder, profile, store] = await Promise.all([apiFetch<BuilderHome>("/builder"), getProfile(), getMyStore()]);
    home = builder;
    name = profile.fullName?.trim().split(/\s+/)[0];
    storeName = store?.name ?? null;
  } catch (error) {
    console.error("[builder]", error);
    return <Alert>{error instanceof ApiError ? error.message : "We couldn't load this page. Refresh it to try again."}</Alert>;
  }
  const hello = greeting(new Date(nowMs()));
  const welcome = (
    <header className="animate-rise px-2 text-center">
      <LogoMark id="mv-builder" className="mx-auto h-11 w-11 lg:h-12 lg:w-12" />
      <p className="mt-2.5 text-sm font-semibold">{brand.ai}</p>
      <h1 className="mt-2 font-headline text-[2.1rem] leading-[1.1] tracking-[-0.015em] [overflow-wrap:anywhere] lg:text-[2.9rem]">{hello}{name && `, ${name}`}</h1>
      <p className="mx-auto mt-2.5 max-w-xs text-[0.95rem] lg:max-w-none text-dust">
        {home.allowed ? "Tell me what you know. I’ll plan it, write it and get its store page ready." : "I plan a product with you, write it, and get its price and store page ready."}
      </p>
    </header>
  );

  if (!home.allowed) {
    return (
      <div className="mx-auto max-w-4xl space-y-8">
        <ChatBar><span className="flex h-9 items-center rounded-full border border-sand bg-paper px-4 text-sm text-dust">Free plan<span className="mx-1.5">•</span><Link href="/dashboard/pro" className="font-semibold text-accent">See Pro</Link></span></ChatBar>
        <div className="pt-2 sm:pt-8">{welcome}</div>
        <ProPitch open={home.open} ideas={home.ideas.flatMap((i) => (i.text && i.icon !== "ask" ? [i.label] : [])).slice(0, 3)} storeName={storeName} />
      </div>
    );
  }
  return (
    <div className="-mb-10 flex h-[calc(100dvh-10.5rem)] min-h-[26rem] flex-col lg:-mb-6 lg:h-[calc(100dvh-4.5rem)]">
      <ChatBar>{home.open && <UsagePill home={home} />}</ChatBar>
      {home.open && !home.paused ? (
        <StartForm ideas={home.ideas} storeName={storeName}>{welcome}</StartForm>
      ) : (
        <div className="flex flex-1 flex-col justify-center gap-8 pb-10">
          {welcome}
          {home.open ? <Paused access={home} /> : <p className="mx-auto max-w-md rounded-2xl border border-dashed border-sand p-6 text-center text-dust">{brand.ai} isn&apos;t switched on yet. Check back soon.</p>}
        </div>
      )}
    </div>
  );
}

/** For creators who aren't on Pro: what it does, with nothing to type into yet */
async function ProPitch({ open, ideas, storeName }: { open: boolean; ideas: string[]; storeName: string | null }) {
  const pro = await getProPlan();
  const steps = [
    ["Say it in your own words", "“Invoice and contract templates for freelance designers in Lagos.” Or: “I'm a nurse. What can I sell?”"],
    ["Watch it get written", "Templates, checklists, planners and guides, with examples in naira and pages to fill in. Ask for changes the way you'd text a friend."],
    ["Put it in your store", "It arrives as a draft with its file, cover, description and price. You read it, add your own touch and publish."],
  ];
  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-cream/10 bg-forest p-6 text-cream sm:p-9">
      {ideas.length > 0 && (
        <div className="mb-8 border-b border-cream/15 pb-7">
          <h2 className="font-semibold">It could make these{storeName && ` for ${storeName}`}</h2>
          <ul className="mt-3 space-y-2 text-sm text-cream/75">
            {ideas.map((idea) => <li key={idea} className="flex gap-2.5"><BulbIcon width={16} height={16} className="mt-0.5 shrink-0 text-accent-light" /> {idea}</li>)}
          </ul>
        </div>
      )}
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
