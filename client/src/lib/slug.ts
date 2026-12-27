// Mirrors server/src/lib/slug.ts for instant feedback while typing.
// The server is the source of truth and checks again on save.

import { siteUrl } from "./site";

export const SLUG_MAX = 30;

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, "");
}

/** What the public store link looks like, e.g. "mindvill.com/creator/ada-books" */
export function storeLink(slug: string): string {
  return `${new URL(siteUrl()).host}/creator/${slug || "your-store"}`;
}
