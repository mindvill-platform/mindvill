"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { apiFetch, ApiError, type Store } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export type StoreFormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: { name: string; slug: string; bio: string; adult?: boolean };
  saved?: boolean;
};

export type SlugCheck = { available: boolean; reason: string | null };

function readForm(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    slug: String(formData.get("slug") ?? "").trim().toLowerCase(),
    bio: String(formData.get("bio") ?? ""),
  };
}

function toFormError(error: unknown, values: StoreFormState["values"]): StoreFormState {
  if (error instanceof ApiError) {
    if (error.code === "slug_taken") return { fieldErrors: { slug: [error.message] }, values };
    if (error.code === "validation_error") return { fieldErrors: error.fieldErrors, values };
    return { error: error.message, values };
  }
  console.error(error);
  return { error: "Something went wrong. Please try again.", values };
}

/** Called while the seller types a link, to show "available" or "taken". */
export async function checkSlug(slug: string): Promise<SlugCheck> {
  await getCurrentUser();
  try {
    return await apiFetch<SlugCheck>(`/stores/slug-available?slug=${encodeURIComponent(slug)}`);
  } catch {
    return { available: false, reason: "Couldn't check this link right now" };
  }
}

export async function createStoreAction(_prev: StoreFormState, formData: FormData): Promise<StoreFormState> {
  await getCurrentUser();
  const store = readForm(formData);
  const values = { ...store, adult: formData.get("adult") === "on" };
  if (!values.adult) return { fieldErrors: { adult: ["Tick the box to confirm you're 18 or over"] }, values };
  try {
    await apiFetch<{ store: Store }>("/stores", { method: "POST", body: JSON.stringify(store) });
  } catch (error) {
    if (error instanceof ApiError && error.code === "store_exists") redirect("/dashboard/store");
    return toFormError(error, values);
  }
  redirect("/dashboard?store=created");
}

export async function updateStoreAction(_prev: StoreFormState, formData: FormData): Promise<StoreFormState> {
  await getCurrentUser();
  const values = readForm(formData);
  try {
    await apiFetch<{ store: Store }>("/stores/me", { method: "PATCH", body: JSON.stringify(values) });
  } catch (error) {
    return toFormError(error, values);
  }
  return { saved: true, values };
}

export type FeePayerState = { error?: string; saved?: boolean };

/** Who pays the platform fee on this store's sales (Addendum A §3) */
export async function setFeePayerAction(_prev: FeePayerState, formData: FormData): Promise<FeePayerState> {
  await getCurrentUser();
  const value = formData.get("feePayer");
  if (value !== "creator" && value !== "customer") return { error: "Choose who pays the fee" };
  try {
    await apiFetch<{ store: Store }>("/stores/me", { method: "PATCH", body: JSON.stringify({ feePayer: value }) });
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    console.error(error);
    return { error: "Something went wrong. Please try again." };
  }
  refresh();
  return { saved: true };
}

type PictureResult = { ok: true } | { ok: false; error: string };

function pictureError(error: unknown): { ok: false; error: string } {
  if (error instanceof ApiError) return { ok: false, error: error.message };
  console.error(error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

/** The API checks the picture's type and size, and returns a one-time upload link. */
export async function requestPictureUploadAction(file: { fileName: string; sizeBytes: number; mimeType: string }): Promise<{ ok: true; upload: { path: string; signedUrl: string } } | { ok: false; error: string }> {
  await getCurrentUser();
  try {
    const { upload } = await apiFetch<{ upload: { path: string; signedUrl: string } }>("/stores/me/picture/uploads", { method: "POST", body: JSON.stringify(file) });
    return { ok: true, upload };
  } catch (error) {
    return pictureError(error);
  }
}

/** After the browser has uploaded it, show the picture on the store. */
export async function setPictureAction(path: string): Promise<PictureResult> {
  await getCurrentUser();
  try {
    await apiFetch("/stores/me/picture", { method: "PUT", body: JSON.stringify({ path }) });
  } catch (error) {
    return pictureError(error);
  }
  refresh();
  return { ok: true };
}

export async function removePictureAction(): Promise<PictureResult> {
  await getCurrentUser();
  try {
    await apiFetch("/stores/me/picture", { method: "DELETE" });
  } catch (error) {
    return pictureError(error);
  }
  refresh();
  return { ok: true };
}
