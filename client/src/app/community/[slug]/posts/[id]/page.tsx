import type { Metadata } from "next";
import Link from "next/link";
import { Comments } from "@/components/community/comments";
import { FullPost } from "@/components/community/post";
import { roomOf } from "@/components/community/room";
import { apiFetch, ApiError } from "@/lib/api";
import { getInside, roomApi, type Comments as CommentPage, type Post } from "@/lib/community";
import { secondary } from "@/lib/looks";

export const metadata: Metadata = { title: "Post", robots: { index: false } };

export default async function PostPage({ params, searchParams }: PageProps<"/community/[slug]/posts/[id]">) {
  const { slug, id } = await params;
  const door = await getInside(slug);
  if (!door) return null;
  const found = await apiFetch<{ post: Post; comments: CommentPage }>(roomApi(slug, `/posts/${encodeURIComponent(id)}`)).catch((error) => {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  });
  const room = roomOf(slug, door);
  if (!found) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-xl font-semibold">This post is gone</h1>
        <p className="mb-6 mt-2 text-dust">Someone may have deleted it.</p>
        <Link href={`/community/${slug}`} className={secondary}>Back to the feed</Link>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href={`/community/${slug}`} className="mb-3 inline-block text-sm font-semibold text-accent">← Feed</Link>
      <FullPost key={`${id}-${found.post.edited}`} room={room} post={found.post} categories={door.community.categories} editing={(await searchParams).edit === "1"} />
      <Comments key={id} room={room} post={id} first={found.comments} total={found.post.comments} />
    </div>
  );
}
