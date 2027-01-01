import Link from "next/link";
import { Composer } from "@/components/community/post-form";
import { EventTeaser } from "@/components/community/events";
import { FeedList } from "@/components/community/feed";
import { Banner, ShareDoor } from "@/components/community/front-door";
import { Beads } from "@/components/community/person";
import { roomOf } from "@/components/community/room";
import { LinkedText } from "@/components/storefront/linked-text";
import { apiFetch } from "@/lib/api";
import { getInside, roomApi, type Feed, type LiveEvent } from "@/lib/community";
import { card } from "@/lib/looks";

export default async function FeedPage({ params, searchParams }: PageProps<"/community/[slug]">) {
  const { slug } = await params;
  const { category: asked } = await searchParams;
  const door = await getInside(slug);
  if (!door) return null;
  const { community, me } = door;
  const category = community.categories.find((c) => c.id === asked) ?? null;
  const [feed, { upcoming }] = await Promise.all([
    apiFetch<Feed>(roomApi(slug, `/posts${category ? `?category=${category.id}` : ""}`)),
    apiFetch<{ upcoming: LiveEvent[] }>(roomApi(slug, "/events")),
  ]);
  const room = roomOf(slug, door);
  const empty = feed.posts.length + feed.pinned.length === 0;
  const chip = (on: boolean) => `inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-sm font-semibold ${on ? "border-accent bg-accent/10 text-accent" : "border-sand bg-paper text-dust hover:text-ink"}`;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
      <div className="min-w-0 space-y-4">
        <div className="relative overflow-hidden rounded-3xl bg-night text-white dark:bg-forest">
          <Banner url={community.coverUrl} name={community.name} className="absolute inset-y-0 right-0 w-2/5 [mask-image:linear-gradient(to_right,transparent,#000_45%)] sm:w-1/2" />
          <div className="relative w-4/5 p-5 sm:w-3/5 sm:p-7">
            <h1 className="font-headline text-3xl leading-[1.05] [overflow-wrap:anywhere] sm:text-[2.6rem]">{community.name}</h1>
            {community.tagline && <p className="mt-2 leading-relaxed text-white/85 [overflow-wrap:anywhere]">{community.tagline}</p>}
          </div>
        </div>
        <div className="lg:hidden">{upcoming[0] && <EventTeaser slug={slug} event={upcoming[0]} />}</div>
        <Composer room={room} categories={community.categories} first={empty} />
        {community.categories.length > 0 && (
          <nav aria-label="Categories" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
            <Link href={`/community/${slug}`} aria-current={!category ? "page" : undefined} className={chip(!category)}>All posts</Link>
            {community.categories.map((c) => <Link key={c.id} href={`/community/${slug}?category=${c.id}`} aria-current={c === category ? "page" : undefined} className={chip(c === category)}>{c.name}</Link>)}
          </nav>
        )}
        {empty ? (
          <div className="rounded-2xl border border-dashed border-sand p-8 text-center">
            <p className="font-semibold">{category ? `Nothing in ${category.name} yet` : "It’s quiet in here"}</p>
            <p className="mt-1 text-dust">{room.readOnly ? "There are no posts to read." : category ? "Your post could be the first." : "Start with a hello. Say who you are and what you’re working on."}</p>
          </div>
        ) : <FeedList key={`${category?.id}-${feed.posts[0]?.id}`} room={room} first={feed} category={category?.id ?? null} />}
      </div>
      <aside className="space-y-4 lg:sticky lg:top-24">
        <div className="hidden lg:block">{upcoming[0] && <EventTeaser slug={slug} event={upcoming[0]} />}</div>
        {community.leaderboard && (
          <Link href={`/community/${slug}/leaderboard`} className={`${card} block p-5 hover:border-accent/50`}>
            <p className="flex items-baseline justify-between gap-3"><span className="font-semibold">{me.standing.name}</span><span className="text-sm text-dust">Level {me.standing.level}</span></p>
            <Beads level={me.standing.level} className="mt-4" />
            <p className="mt-4 text-sm text-dust">{me.standing.toNext === null ? "You’re at the top level." : `${me.standing.toNext} more ${me.standing.toNext === 1 ? "like" : "likes"} on your posts and comments to reach level ${me.standing.level + 1}.`}</p>
          </Link>
        )}
        <section className={`${card} p-5`}>
          <h2 className="font-semibold">About</h2>
          <p className="mt-1 text-sm text-dust">{community.members.toLocaleString("en-NG")} {community.members === 1 ? "member" : "members"}{community.courses ? ` · ${community.courses} ${community.courses === 1 ? "course" : "courses"}` : ""}</p>
          {community.about && <LinkedText text={community.about} className="mt-3 line-clamp-[12] text-sm leading-relaxed" />}
          {community.published && <div className="mt-4"><ShareDoor slug={slug} name={community.name} /></div>}
        </section>
      </aside>
    </div>
  );
}
