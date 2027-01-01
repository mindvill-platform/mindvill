"use client";

import Link from "next/link";
import { useState } from "react";
import { morePostsAction } from "@/app/community/actions";
import { ChatIcon, MegaphoneIcon, PinIcon } from "@/components/dashboard/icons";
import { LinkedText } from "@/components/storefront/linked-text";
import type { Feed as Posts, Post } from "@/lib/community";
import { card, secondary } from "@/lib/looks";
import { useAct } from "@/lib/use-act";
import { Like } from "./like";
import { Avatar, RoleTag } from "./person";
import { PostMenu } from "./post-menu";
import type { Room } from "./room";
import { Ago } from "./time";

/** Give it a new `key` when what's at the top changes, so it starts again from there */
export function FeedList({ room, first, category }: { room: Room; first: Posts; category: string | null }) {
  const [more, setMore] = useState<Post[]>([]);
  const [next, setNext] = useState(first.next);
  const [gone, setGone] = useState<string[]>([]);
  const { pending, error, run } = useAct();
  const seen = new Set(gone);
  const posts = [...first.pinned, ...first.posts, ...more].filter((p) => !seen.has(p.id) && seen.add(p.id));
  return (
    <div className="space-y-4">
      {posts.map((p) => <PostCard key={p.id} room={room} post={p} onGone={() => setGone((g) => [...g, p.id])} />)}
      {error && <p role="alert" className="text-center text-sm text-clay">{error}</p>}
      {next && <button type="button" disabled={pending} onClick={() => run(() => morePostsAction(room.slug, category, next), (page) => { setMore([...more, ...page.posts]); setNext(page.next); })} className={`${secondary} mx-auto flex`}>{pending ? "Loading…" : "Show older posts"}</button>}
    </div>
  );
}

export function PostTop({ room, post, menu }: { room: Room; post: Post; menu: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <Avatar person={post.author} />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-2"><span className="truncate font-semibold">{post.author.name}</span><RoleTag role={post.author.role} /></p>
        <p className="text-sm text-dust">
          <Ago at={post.createdAt} />{post.edited && ", edited"}
          {post.category && <> in <Link href={`/community/${room.slug}?category=${post.category.id}`} className="font-medium hover:text-ink hover:underline">{post.category.name}</Link></>}
        </p>
      </div>
      {menu}
    </div>
  );
}

function PostCard({ room, post, onGone }: { room: Room; post: Post; onGone: () => void }) {
  const href = `/community/${room.slug}/posts/${post.id}`;
  return (
    <article className={`${card} p-4 sm:p-5 ${post.announcement ? "border-accent/45" : ""}`}>
      {(post.pinned || post.announcement) && (
        <p className="mb-3 flex gap-4 text-sm font-semibold text-accent">
          {post.pinned && <span className="flex items-center gap-1.5"><PinIcon width={15} height={15} /> Pinned</span>}
          {post.announcement && <span className="flex items-center gap-1.5"><MegaphoneIcon width={16} height={16} /> Announcement</span>}
        </p>
      )}
      <PostTop room={room} post={post} menu={<PostMenu room={room} post={post} onGone={onGone} />} />
      <h2 className="mt-3 text-lg font-semibold leading-snug [overflow-wrap:anywhere]"><Link href={href} className="hover:underline">{post.title}</Link></h2>
      {post.body && <LinkedText text={post.body} className="mt-1.5 line-clamp-5 leading-relaxed text-ink/85" />}
      {post.more && <Link href={href} className="mt-1 inline-block text-sm font-semibold text-accent">Read all of it</Link>}
      {post.image && (
        <Link href={href} className="mt-3 block" aria-label={`The picture on ${post.title}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.image} alt="" loading="lazy" className="max-h-[26rem] w-full rounded-xl bg-sand/40 object-cover" />
        </Link>
      )}
      <div className="-mb-1.5 -ml-2.5 mt-2.5 flex items-center gap-1">
        <Like room={room} what={{ post: post.id }} liked={post.liked} likes={post.likes} mine={post.mine} />
        <Link href={`${href}#comments`} className="inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold text-dust hover:bg-sand/50" aria-label={`${post.comments} ${post.comments === 1 ? "comment" : "comments"}`}><ChatIcon width={19} height={19} /> {post.comments || "Comment"}</Link>
      </div>
    </article>
  );
}
