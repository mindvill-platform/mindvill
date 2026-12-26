"use server";

import { ApiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getMyProducts, getMyStore } from "@/lib/data";

/** The creator's products, for the "Find" box. Loaded when it's first opened. */
export async function productsToFind(): Promise<{ id: string; title: string; status: string }[]> {
  await getCurrentUser();
  try {
    if (!(await getMyStore())) return [];
    return (await getMyProducts()).map((p) => ({ id: p.id, title: p.title, status: p.status }));
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    console.error("[find] Couldn't load the products:", error);
    return [];
  }
}
