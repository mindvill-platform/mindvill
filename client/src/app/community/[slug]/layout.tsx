import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FrontDoor, doorUrl } from "@/components/community/front-door";
import { Avatar } from "@/components/community/person";
import { Bell, RoomTabs } from "@/components/community/tabs";
import { GearIcon } from "@/components/dashboard/icons";
import { Logo } from "@/components/marketing/logo";
import { PageWorking } from "@/components/ui/working";
import { brand } from "@/lib/brand";
import { getDoor, type Door } from "@/lib/community";
import { getProfile } from "@/lib/data";
import { summary } from "@/lib/storefront";

type Props = { params: Promise<{ slug: string }> };

/** For the preview when someone shares it on WhatsApp */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const door = await getDoor(slug);
  if (!door) notFound();
  const { name, tagline, about, coverUrl } = door.community;
  const description = tagline ?? summary(about) ?? `A community by ${door.store.name} on ${brand.name}.`;
  const image = coverUrl ?? door.store.logoUrl;
  return {
    title: { default: `${name} · ${brand.name}`, template: `%s · ${name}` },
    description,
    alternates: { canonical: doorUrl(slug) },
    openGraph: { title: name, description, url: doorUrl(slug), siteName: brand.name, ...(image ? { images: [image] } : {}) },
    twitter: { card: coverUrl ? "summary_large_image" : "summary", title: name, description },
  };
}

export default function CommunityLayout({ children, params }: { children: ReactNode } & Props) {
  return (
    <div className="console flex min-h-full flex-1 flex-col bg-cream text-ink">
      <Suspense fallback={<PageWorking className="h-dvh" />}>
        <Room params={params}>{children}</Room>
      </Suspense>
    </div>
  );
}

async function Room({ children, params }: { children: ReactNode } & Props) {
  const { slug } = await params;
  const door = await getDoor(slug);
  if (!door) notFound();
  if (!door.me) {
    const name = door.signedIn ? ((await getProfile().catch(() => null))?.fullName ?? "") : "";
    return (
      <>
        <header className="flex h-16 items-center justify-between px-4 sm:px-6"><Link href="/" aria-label={brand.name}><Logo /></Link>{door.signedIn && <Link href="/community" className="text-sm font-semibold text-accent">Your communities</Link>}</header>
        <main><FrontDoor slug={slug} door={door} name={name} /></main>
      </>
    );
  }
  const { community, me } = door;
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-sand bg-paper/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link href="/community" aria-label="Your communities" className="shrink-0"><Mark door={door} /></Link>
          <Link href={`/community/${slug}`} className="min-w-0 flex-1 truncate font-semibold lg:max-w-60">{community.name}</Link>
          <div className="hidden flex-1 justify-center lg:flex"><RoomTabs slug={slug} leaderboard={community.leaderboard} /></div>
          <div className="flex shrink-0 items-center gap-1.5">
            {door.owner && <Link href="/dashboard/community" aria-label="Manage the community" title="Manage the community" className="grid h-10 w-10 place-items-center rounded-full text-ink/80 hover:bg-sand/60"><GearIcon width={21} height={21} /></Link>}
            <Bell slug={slug} unread={me.unread} />
            <Link href={`/community/${slug}/settings`} aria-label="Your name and emails" className="ml-1 rounded-full"><Avatar person={{ id: me.id, name: me.name }} /></Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 sm:px-6 lg:pb-16 lg:pt-8">
        {door.readOnly && (
          <p className="mb-5 rounded-2xl bg-sand/50 p-4 text-sm leading-relaxed">
            {door.owner ? <>Your Pro plan has ended, so nobody can post here for now. Everything is saved. <Link href="/dashboard/pro" className="font-semibold text-accent">Go Pro again</Link> to open it up.</> : <><strong className="font-semibold">This community is read-only for now.</strong> You can still see every post, course and file you have.</>}
          </p>
        )}
        {!community.published && <p className="mb-5 rounded-2xl bg-accent/8 p-4 text-sm leading-relaxed">Only you can see this community so far. <Link href="/dashboard/community" className="font-semibold text-accent">Finish setting it up</Link> to let people in.</p>}
        <Suspense fallback={<PageWorking className="h-96" />}>{children}</Suspense>
      </main>
      <RoomTabs slug={slug} leaderboard={community.leaderboard} phone />
    </>
  );
}

function Mark({ door: { store } }: { door: Door }) {
  return store.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={store.logoUrl} alt="" className="h-9 w-9 rounded-lg object-cover" />
  ) : <span className="grid h-9 w-9 place-items-center rounded-lg bg-forest text-sm font-bold text-white">{store.name.trim().charAt(0).toUpperCase()}</span>;
}
