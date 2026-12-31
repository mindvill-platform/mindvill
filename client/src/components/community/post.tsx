"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MegaphoneIcon } from "@/components/dashboard/icons";
import { LinkedText } from "@/components/storefront/linked-text";
import type { Category, Post } from "@/lib/community";
import { card } from "@/lib/looks";
import { PostTop } from "./feed";
import { Like } from "./like";
import { PostForm } from "./post-form";
import { PostMenu } from "./post-menu";
import type { Room } from "./room";

/** A post on its own page, with all of its words */
export function FullPost({ room, post, categories, editing }: { room: Room; post: Post; categories: Category[]; editing: boolean }) {
  const [edit, setEdit] = useState(editing && post.mine && !room.readOnly);
  const router = useRouter();
  const done = () => { setEdit(false); if (editing) router.replace(`/community/${room.slug}/posts/${post.id}`, { scroll: false }); };
  if (edit) return <PostForm room={room} categories={categories} post={post} onClose={done} onDone={done} />;
  return (
    <article className={`${card} p-5 sm:p-7`}>
      {post.announcement && <p className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-accent"><MegaphoneIcon width={16} height={16} /> Announcement</p>}
      <PostTop room={room} post={post} menu={<PostMenu room={room} post={post} alone onEdit={() => setEdit(true)} />} />
      <h1 className="mt-4 text-2xl font-semibold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-3xl">{post.title}</h1>
      {post.body && <LinkedText text={post.body} className="mt-3 text-[1.05rem] leading-relaxed" />}
      {post.image && (
        <a href={post.image} target="_blank" rel="noreferrer" className="mt-5 block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.image} alt="Open the picture" className="max-h-[80vh] w-full rounded-xl bg-sand/40 object-contain" />
        </a>
      )}
      <div className="-mb-1.5 -ml-2.5 mt-3"><Like room={room} what={{ post: post.id }} liked={post.liked} likes={post.likes} mine={post.mine} /></div>
    </article>
  );
}
