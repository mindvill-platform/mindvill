import "server-only";
import { getFeeTerms, getMyProducts } from "@/lib/data";
import { getOwnCommunity } from "@/lib/community";
import type { AccessOptions } from "./access-picker";

/** What "Who can open it" offers this creator. `not`: the course itself, which can't unlock itself. */
export async function accessOptions(not?: string): Promise<AccessOptions> {
  const [fees, products, own] = await Promise.all([getFeeTerms(), getMyProducts(), getOwnCommunity()]);
  return {
    fees,
    products: products.filter((p) => p.id !== not && p.status !== "archived" && !(p.kind === "course" && p.courseAccess !== "purchase")).map((p) => ({ id: p.id, title: p.title })),
    community: own?.community ? { open: Boolean(own.community.publishedAt), levels: own.community.levelNames } : null,
  };
}
