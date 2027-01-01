"use server";

import { redirect } from "next/navigation";
import { attempt } from "@/lib/act";
import { apiFetch } from "@/lib/api";
import { roomApi, type Comments, type Feed } from "@/lib/community";

// The API checks every one of these: who's asking, whether they're still in the community, and what they sent.
const id = encodeURIComponent;
const send = <T = { ok: true }>(slug: string, path: string, method: string, body?: unknown) =>
  apiFetch<T>(roomApi(slug, path), { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const joinAction = async (slug: string, name: string) => attempt(() => send(slug, "/join", "POST", { name }));
export async function leaveAction(slug: string) {
  const left = await attempt(() => send(slug, "/leave", "POST"), { quiet: true });
  if (left.ok) redirect("/community");
  return left;
}
export type MeChanges = { name?: string; emailReplies?: boolean; emailAnnouncements?: boolean; emailEvents?: boolean };
export const saveMeAction = async (slug: string, changes: MeChanges) => attempt(() => send(slug, "/me", "PATCH", changes));

// ---------- Posts ----------
/** imagePath: left out to keep the picture as it is */
export type PostInput = { title: string; body: string; categoryId: string | null; imagePath?: string | null; announcement?: boolean };

export const morePostsAction = async (slug: string, category: string | null, cursor: string) =>
  attempt(() => apiFetch<Feed>(roomApi(slug, `/posts?${new URLSearchParams({ ...(category ? { category } : {}), cursor })}`)), { quiet: true });
export const createPostAction = async (slug: string, input: PostInput) => attempt(() => send<{ id: string; emailed: boolean }>(slug, "/posts", "POST", input));
export const updatePostAction = async (slug: string, post: string, input: PostInput) => attempt(() => send(slug, `/posts/${id(post)}`, "PUT", input));
export async function deletePostAction(slug: string, post: string, leave: boolean) {
  const gone = await attempt(() => send(slug, `/posts/${id(post)}`, "DELETE"), { quiet: leave });
  if (gone.ok && leave) redirect(`/community/${id(slug)}`);
  return gone;
}
export const pinPostAction = async (slug: string, post: string, pinned: boolean) => attempt(() => send(slug, `/posts/${id(post)}/pin`, "PUT", { pinned }));
export const imageTicketAction = async (slug: string, file: { fileName: string; sizeBytes: number; mimeType: string }) =>
  attempt(() => send<{ upload: { path: string; signedUrl: string } }>(slug, "/images", "POST", file), { quiet: true });
export const likeAction = async (slug: string, what: { post: string } | { comment: string }, liked: boolean) =>
  attempt(() => send<{ liked: boolean; likes: number }>(slug, "post" in what ? `/posts/${id(what.post)}/like` : `/comments/${id(what.comment)}/like`, "PUT", { liked }), { quiet: true });

// ---------- Comments ----------
// The page keeps its own list, so these don't load it again
export const moreCommentsAction = async (slug: string, post: string, cursor: string) => attempt(() => apiFetch<Comments>(roomApi(slug, `/posts/${id(post)}/comments?${new URLSearchParams({ cursor })}`)), { quiet: true });
export const addCommentAction = async (slug: string, post: string, body: string, parentId: string | null) => attempt(() => send<{ id: string }>(slug, `/posts/${id(post)}/comments`, "POST", { body, parentId }), { quiet: true });
export const editCommentAction = async (slug: string, comment: string, body: string) => attempt(() => send(slug, `/comments/${id(comment)}`, "PUT", { body }), { quiet: true });
export const deleteCommentAction = async (slug: string, comment: string) => attempt(() => send(slug, `/comments/${id(comment)}`, "DELETE"), { quiet: true });

// ---------- Looking after the place ----------
type About = { postId: string } | { commentId: string };
export const reportAction = async (slug: string, about: About, reason: string) => attempt(() => send(slug, "/reports", "POST", { ...about, reason }), { quiet: true });
export const dismissReportAction = async (slug: string, about: About) => attempt(() => send(slug, "/moderation/dismiss", "POST", about));
export const removeReportedAction = async (slug: string, about: About) => attempt(() => send(slug, "postId" in about ? `/posts/${id(about.postId)}` : `/comments/${id(about.commentId)}`, "DELETE"));
export const moderateAction = async (slug: string, member: string, action: "remove" | "ban" | "unban" | "promote" | "demote") => attempt(() => send(slug, `/members/${id(member)}/${id(action)}`, "POST"));
export const readNoticesAction = async (slug: string) => attempt(() => send(slug, "/notices/read", "POST"));

// ---------- Events ----------
export type EventInput = { title: string; description: string; link: string; startsAt: string; endsAt: string; weekly: boolean };
export const saveEventAction = async (slug: string, event: string | null, input: EventInput) => attempt(() => send<{ id?: string }>(slug, event ? `/events/${id(event)}` : "/events", event ? "PUT" : "POST", input));
export const cancelEventAction = async (slug: string, event: string) => attempt(() => send(slug, `/events/${id(event)}`, "DELETE"));
export const goingAction = async (slug: string, event: string, going: boolean) => attempt(() => send(slug, `/events/${id(event)}/going`, "PUT", { going }));
