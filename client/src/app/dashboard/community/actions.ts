"use server";

import { attempt } from "@/lib/act";
import { apiFetch } from "@/lib/api";

// The API finds the community from who's signed in, and checks everything again.
const id = encodeURIComponent;
const send = <T = unknown>(path: string, method: string, body?: unknown) => apiFetch<T>(`/my-community${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export type Basics = { name: string; tagline: string; access: "free" | "product" };
export type Changes = Partial<Basics & { about: string; leaderboard: boolean; levelNames: string[]; published: boolean }>;

export const createCommunityAction = async (input: Basics) => attempt(() => send("", "POST", input));
export const updateCommunityAction = async (changes: Changes) => attempt(() => send("", "PATCH", changes));
export const setJoinAction = async (access: Basics["access"], products: { productId: string; accessDays: number | null }[], moved: boolean) => attempt(async () => {
  if (access === "product" && moved) await send("/products", "PUT", { products });
  await send("", "PATCH", { access });
});
export const addPastBuyersAction = async (product: string) => attempt(() => send<{ added: number }>(`/products/${id(product)}/past-buyers`, "POST"));
export const inviteAction = async (emails: string[]) => attempt(() => send<{ invited: number; already: number }>("/invites", "POST", { emails }));
export const cancelInviteAction = async (invite: string) => attempt(() => send(`/invites/${id(invite)}`, "DELETE"));
export const saveCategoryAction = async (category: string | null, input: { name: string; staffOnly: boolean }) => attempt(() => send(category ? `/categories/${id(category)}` : "/categories", category ? "PUT" : "POST", input));
export const deleteCategoryAction = async (category: string) => attempt(() => send(`/categories/${id(category)}`, "DELETE"));
export const coverTicketAction = async (file: { fileName: string; sizeBytes: number; mimeType: string }) => attempt(() => send<{ upload: { path: string; signedUrl: string } }>("/cover/upload", "POST", file), { quiet: true });
export const setCoverAction = async (path: string | null) => attempt(() => send("/cover", "PUT", { path }));
