import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { doorUrl, ShareDoor } from "@/components/community/front-door";
import { AdirePattern } from "@/components/dashboard/adire";
import { ArrowIcon, CheckIcon, PeopleIcon } from "@/components/dashboard/icons";
import { ProPitch } from "@/components/dashboard/pro-pitch";
import { PageWorking } from "@/components/ui/working";
import { apiFetch } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getOwnCommunity, roomApi, type OwnCommunity } from "@/lib/community";
import { getMyProducts, getMyStore, getProPlan } from "@/lib/data";
import { longDate } from "@/lib/dates";
import { card, primary } from "@/lib/looks";
import { AboutPanel, CategoriesPanel, CoverPanel, InvitesPanel, JoinPanel, LevelsPanel, OpenButton, StartForm } from "./tools";

export const metadata: Metadata = { title: "Community" };

export default function CommunityPage() {
  return <Suspense fallback={<PageWorking className="h-96" />}><Manage /></Suspense>;
}

const POINTS = [
  "One home for your buyers and students: a feed, courses, live events and a members’ list.",
  "Make it free to join, or let people in when they buy something. Mindvill checks the payment for you.",
  "Members earn points for helping each other, and courses can open as they level up.",
];
const title = "font-display text-[1.9rem] font-medium leading-tight tracking-tight sm:text-[2.2rem]";

async function Manage() {
  await getCurrentUser();
  const [store, own, pro] = await Promise.all([getMyStore(), getOwnCommunity(), getProPlan()]);
  // Someone with no store and no Pro sees what it is before being asked for anything
  if (!own?.community && !(own?.teaching.allowed ?? pro?.active)) return <ProPitch icon={<PeopleIcon />} title="Your own community is part of Pro" points={POINTS} open={Boolean(pro?.open)} />;
  if (!store || !own) {
    return (
      <section className={`${card} p-8 text-center`}>
        <h1 className="font-display text-2xl font-medium">Create your store first</h1>
        <p className="mx-auto mt-2 max-w-md text-dust">Your community uses your store’s name and link.</p>
        <Link href="/dashboard/store/new" className={`${primary} mt-5`}>Create your store</Link>
      </section>
    );
  }
  const { community: c, teaching, slug } = own;
  if (!c) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <h1 className={title}>Start your community</h1>
          <p className="mt-2 text-dust">A place for the people who buy from you to ask questions, share wins and learn together. No more scattered WhatsApp groups.</p>
        </div>
        <StartForm store={store.name} />
      </div>
    );
  }
  const [products, reports] = await Promise.all([getMyProducts(), apiFetch<{ open: number }>(roomApi(slug, "/moderation/count")).catch(() => ({ open: 0 }))]);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className={`${title} [overflow-wrap:anywhere]`}>{c.name}</h1>
          <p className="mt-1.5 text-dust">{c.publishedAt ? `${c.members.toLocaleString("en-NG")} ${c.members === 1 ? "member" : "members"} · ${doorUrl(slug).replace(/^https?:\/\//, "")}` : "Not open yet. Only you can see it."}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {c.publishedAt && <ShareDoor slug={slug} name={c.name} />}
          <Link href={`/community/${slug}`} className={primary}>Go to the community</Link>
        </div>
      </header>
      {reports.open > 0 && <Link href={`/community/${slug}/moderation`} className="flex items-center justify-between gap-4 rounded-2xl bg-accent/8 p-4 font-semibold">{reports.open === 1 ? "Someone reported a post or comment" : `${reports.open} posts or comments were reported`}<span className="flex shrink-0 items-center gap-1.5 text-accent">Look <ArrowIcon width={16} height={16} /></span></Link>}
      {!teaching.allowed ? (
        <section className={`${card} p-6`}>
          <h2 className="text-lg font-semibold">Your community is read-only</h2>
          <p className="mt-2 max-w-xl leading-relaxed text-dust">Your Pro plan has ended, so nobody can post or join. Members can still read everything, take the courses they have and download their files. Go Pro again and it carries on where it stopped.</p>
          <Link href="/dashboard/pro" className={`${primary} mt-5`}>Go Pro again</Link>
        </section>
      ) : (
        <>
          {!pro?.active && teaching.until && <p className="rounded-2xl bg-accent/8 p-4 text-sm leading-relaxed">Your Pro plan has ended. Your community stays open until {longDate.format(new Date(teaching.until))}, then becomes read-only. <Link href="/dashboard/pro" className="font-semibold text-accent">Go Pro again</Link></p>}
          <Setup own={own} community={c} />
          <CoverPanel url={c.coverUrl} />
          <AboutPanel community={c} />
          <JoinPanel community={c} products={products.filter((p) => p.status !== "archived" && !(p.kind === "course" && p.courseAccess !== "purchase"))} />
          <InvitesPanel community={c} />
          <CategoriesPanel categories={c.categories} />
          <LevelsPanel key={c.levelNames.join()} community={c} />
          {c.publishedAt && <OpenButton open />}
        </>
      )}
    </div>
  );
}

/** What a new community needs. It goes away once everything is done. */
function Setup({ own: { slug }, community: c }: { own: OwnCommunity; community: NonNullable<OwnCommunity["community"]> }) {
  const room = `/community/${slug}`;
  const steps = [
    { done: Boolean(c.coverUrl), title: "Add a cover", href: "#cover" },
    { done: Boolean(c.about), title: "Say what happens inside", href: "#about" },
    ...(c.access === "product" ? [{ done: c.products.length > 0, title: "Choose what lets people in", href: "#join" }] : []),
    { done: c.counts.posts > 0, title: "Write a welcome post", href: room },
    { done: c.counts.courses > 0, title: "Publish a course", href: "/dashboard/courses" },
    { done: c.counts.events > 0, title: "Plan your first live event", href: `${room}/events` },
    { done: Boolean(c.publishedAt), title: "Open the doors", href: "#open" },
    { done: c.members > 1 || c.waiting.length > 0, title: "Invite your first people", href: "#invites" },
  ];
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;
  return (
    <section id="open" className="relative isolate scroll-mt-6 overflow-hidden rounded-2xl border border-cream/10 bg-forest p-6 text-cream sm:p-8">
      <AdirePattern className="pointer-events-none absolute inset-0 -z-10 text-cream/[0.09]" />
      <div className="flex items-baseline justify-between gap-4"><h2 className="font-display text-2xl font-medium">{c.publishedAt ? "Your doors are open. Keep going." : "Get it ready for people"}</h2><p className="tabular shrink-0 text-sm text-cream/75">{done} of {steps.length} done</p></div>
      <ul className="mt-5 grid gap-x-8 sm:grid-cols-2">
        {steps.map((s) => (
          <li key={s.title} className="border-t border-cream/12">
            <Link href={s.href} className="flex min-h-13 items-center gap-3 py-2">
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${s.done ? "bg-accent text-white" : "border border-cream/40"}`}>{s.done && <CheckIcon width={15} height={15} strokeWidth={2.5} />}</span>
              <span className={s.done ? "text-cream/65" : "font-semibold"}>{s.title}{s.done && <span className="sr-only"> (done)</span>}</span>
            </Link>
          </li>
        ))}
      </ul>
      {!c.publishedAt && <div className="mt-6"><OpenButton open={false} /></div>}
    </section>
  );
}
