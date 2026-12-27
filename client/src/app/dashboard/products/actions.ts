"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { apiFetch, ApiError, type ProductDetail } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { nairaToKobo } from "@/lib/money";

export type ProductFormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: { title: string; price: string; description: string; nextSteps?: string };
  saved?: boolean;
};
export type ActionResult = { ok: true } | { ok: false; error: string };
export type UploadTicket = { bucket: string; path: string; token: string; signedUrl: string };

const productId = z.uuid();

function readForm(formData: FormData) {
  return {
    title: String(formData.get("title") ?? ""),
    price: String(formData.get("price") ?? ""),
    description: String(formData.get("description") ?? ""),
    // Only a service's form has this box
    ...(formData.has("nextSteps") ? { nextSteps: String(formData.get("nextSteps")) } : {}),
  };
}

function toBody(values: NonNullable<ProductFormState["values"]>) {
  const price = nairaToKobo(values.price);
  if (price === null) return { error: { price: ["Enter a price in naira, e.g. 5000"] } };
  return { body: { title: values.title, price, description: values.description, ...(values.nextSteps === undefined ? {} : { nextSteps: values.nextSteps }) } };
}

function formError(error: unknown, values: ProductFormState["values"]): ProductFormState {
  if (error instanceof ApiError) {
    if (error.code === "validation_error") return { fieldErrors: error.fieldErrors, values };
    return { error: error.message, values };
  }
  console.error(error);
  return { error: "Something went wrong. Please try again.", values };
}

function result(error: unknown): { ok: false; error: string } {
  if (error instanceof ApiError) return { ok: false, error: error.message };
  console.error(error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function createProductAction(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await getCurrentUser();
  const values = readForm(formData);
  const { body, error } = toBody(values);
  if (error) return { fieldErrors: error, values };
  let id: string;
  try {
    ({ product: { id } } = await apiFetch<{ product: ProductDetail }>("/products", { method: "POST", body: JSON.stringify({ ...body, kind: formData.get("kind") === "service" ? "service" : "digital" }) }));
  } catch (e) {
    return formError(e, values);
  }
  redirect(`/dashboard/products/${id}?new=1`);
}

export async function updateProductAction(id: string, _prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await getCurrentUser();
  const values = readForm(formData);
  const { body, error } = toBody(values);
  if (error) return { fieldErrors: error, values };
  try {
    await apiFetch(`/products/${productId.parse(id)}`, { method: "PATCH", body: JSON.stringify(body) });
  } catch (e) {
    return formError(e, values);
  }
  refresh();
  return { saved: true, values };
}

export async function setStatusAction(id: string, status: "draft" | "published"): Promise<ActionResult> {
  await getCurrentUser();
  try {
    await apiFetch(`/products/${productId.parse(id)}`, { method: "PATCH", body: JSON.stringify({ status }) });
  } catch (e) {
    return result(e);
  }
  refresh();
  return { ok: true };
}

export async function deleteProductAction(id: string): Promise<ActionResult> {
  await getCurrentUser();
  try {
    await apiFetch(`/products/${productId.parse(id)}`, { method: "DELETE" });
  } catch (e) {
    return result(e);
  }
  redirect("/dashboard/products?deleted=1");
}

/** Step 1 of an upload: the API checks it and returns a one-time upload link. */
export async function requestUploadAction(
  id: string,
  file: { kind: "file" | "cover"; fileName: string; sizeBytes: number; mimeType: string },
): Promise<{ ok: true; upload: UploadTicket } | { ok: false; error: string }> {
  await getCurrentUser();
  try {
    const { upload } = await apiFetch<{ upload: UploadTicket }>(`/products/${productId.parse(id)}/uploads`, {
      method: "POST",
      body: JSON.stringify(file),
    });
    return { ok: true, upload };
  } catch (e) {
    return result(e);
  }
}

/** Step 3: after the browser has uploaded it, record the file on the product. */
export async function confirmFileAction(id: string, file: { path: string; fileName: string; mimeType: string }): Promise<ActionResult> {
  await getCurrentUser();
  try {
    await apiFetch(`/products/${productId.parse(id)}/files`, { method: "POST", body: JSON.stringify(file) });
  } catch (e) {
    return result(e);
  }
  refresh();
  return { ok: true };
}

export async function setCoverAction(id: string, path: string): Promise<ActionResult> {
  await getCurrentUser();
  try {
    await apiFetch(`/products/${productId.parse(id)}/cover`, { method: "PUT", body: JSON.stringify({ path }) });
  } catch (e) {
    return result(e);
  }
  refresh();
  return { ok: true };
}

export async function removeCoverAction(id: string): Promise<ActionResult> {
  await getCurrentUser();
  try {
    await apiFetch(`/products/${productId.parse(id)}/cover`, { method: "DELETE" });
  } catch (e) {
    return result(e);
  }
  refresh();
  return { ok: true };
}

export async function deleteFileAction(id: string, fileId: string): Promise<ActionResult> {
  await getCurrentUser();
  try {
    await apiFetch(`/products/${productId.parse(id)}/files/${z.uuid().parse(fileId)}`, { method: "DELETE" });
  } catch (e) {
    return result(e);
  }
  refresh();
  return { ok: true };
}

export async function fileDownloadAction(id: string, fileId: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  await getCurrentUser();
  try {
    const { url } = await apiFetch<{ url: string }>(`/products/${productId.parse(id)}/files/${z.uuid().parse(fileId)}/download`);
    return { ok: true, url };
  } catch (e) {
    return result(e);
  }
}
