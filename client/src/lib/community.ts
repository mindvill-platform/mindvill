import "server-only";
import { cache } from "react";
import { apiFetch, apiRaw, ApiError, type ProductStatus, type Teaching } from "./api";
import type { Verdict, Ways } from "./course-access";

export type Role = "owner" | "moderator" | "member";
export type MemberState = "none" | "active" | "expired" | "removed" | "banned";
/** toNext and next: null at the top level */
export type Standing = { points: number; level: number; name: string; toNext: number | null; from: number; next: number | null };
export type Category = { id: string; name: string; staffOnly: boolean };
export type Me = {
  id: string; name: string; role: Role; joinedAt: string; expiresAt: string | null; emailReplies: boolean; emailAnnouncements: boolean; emailEvents: boolean; standing: Standing; unread: number;
};
/** What anyone can see of a community, and how this person stands in it. me: only while they're in. */
export type Door = {
  community: {
    name: string; tagline: string | null; about: string | null; coverUrl: string | null; access: "free" | "product"; leaderboard: boolean; published: boolean; members: number; courses: number;
    products: { title: string; slug: string; price: number; coverImageUrl: string | null; accessDays: number | null }[]; categories: Category[];
  };
  store: { name: string; slug: string; logoUrl: string | null };
  state: MemberState; readOnly: boolean; staff: boolean; owner: boolean; signedIn: boolean; me: Me | null; expiredAt: string | null;
};
export type Person = { id: string; name: string; role: Role; level: number; levelName: string };
export type Post = {
  id: string; title: string; body: string; more: boolean; image: string | null; announcement: boolean; pinned: boolean; edited: boolean; createdAt: string;
  category: { id: string; name: string } | null; author: Person; mine: boolean; likes: number; liked: boolean; comments: number;
};
export type Feed = { pinned: Post[]; posts: Post[]; next: string | null };
export type Reply = { id: string; body: string; deleted: boolean; edited: boolean; createdAt: string; likes: number; liked: boolean; author: Person | null; mine: boolean };
export type Comments = { items: (Reply & { replies: Reply[] })[]; next: string | null };
export type Member = Person & { state: MemberState; joinedAt: string; me: boolean; expiresAt?: string | null };
export type MemberFilter = "active" | "expired" | "removed" | "banned";
export type Period = "7d" | "30d" | "all";
export type Board = {
  period: Period; top: (Person & { rank: number; points: number; me: boolean })[]; me: { rank: number | null; points: number; standing: Standing }; levels: { level: number; name: string; from: number }[];
};
export type LiveEvent = { id: string; title: string; description: string | null; link: string | null; weekly: boolean; startsAt: string; endsAt: string; going: number; imGoing: boolean };
export type Notice = { id: string; kind: "reply" | "comment" | "announcement" | "event" | "level"; text: string; postId: string | null; commentId: string | null; eventId: string | null; read: boolean; createdAt: string };
export type RoomCourse = {
  id: string; title: string; slug: string; description: string | null; coverImageUrl: string | null; price: number; lessonCount: number; done: number; verdict: Verdict; ways: Ways; token: string | null;
};
export type Report = { postId: string; commentId: string | null; title: string | null; text: string; author: { id: string; name: string; role: Role; status: string }; reasons: string[]; createdAt: string };
export type LogEntry = { id: number; actor: string; action: string; target: string | null; details: string | null; createdAt: string };
export type Mine = { name: string; tagline: string | null; coverUrl: string | null; slug: string; storeName: string; logoUrl: string | null; unread: number; role: Role; state: MemberState };

/** The owner's own settings */
export type OwnCommunity = {
  teaching: Teaching; slug: string;
  community: null | {
    name: string; tagline: string | null; about: string | null; coverUrl: string | null; access: "free" | "product"; leaderboard: boolean; publishedAt: string | null; levelNames: string[];
    products: { id: string; title: string; status: ProductStatus; accessDays: number | null; includePast: boolean }[];
    categories: Category[]; waiting: { id: string; email: string }[]; members: number; counts: { posts: number; events: number; courses: number };
  };
};

export const roomApi = (slug: string, path = "") => `/community/${encodeURIComponent(slug)}${path}`;

/** Anyone's view of the front door, signed in or not. Null if there's no such community. */
export const getDoor = cache(async (slug: string): Promise<Door | null> => {
  const res = await apiRaw(roomApi(slug));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Couldn't load the community (${res.status})`);
  return (await res.json()) as Door;
});

/**
 * The door, for a page inside. Null when this person isn't in: the layout is already showing them the
 * front door, so the page draws nothing. The API checks again on every request for what's inside.
 */
export const getInside = cache(async (slug: string) => {
  const door = await getDoor(slug);
  return door?.me ? { ...door, me: door.me } : null;
});
export type Inside = NonNullable<Awaited<ReturnType<typeof getInside>>>;

export const getMyCommunities = cache(async () => (await apiFetch<{ communities: Mine[] }>("/community")).communities);

/** Null if they have no store yet */
export const getOwnCommunity = cache(async (): Promise<OwnCommunity | null> => {
  try {
    return await apiFetch<OwnCommunity>("/my-community");
  } catch (error) {
    if (error instanceof ApiError && error.code === "no_store") return null;
    throw error;
  }
});
