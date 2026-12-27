// Public store pages (mindvill.com/creator/<store>) are live, so the share kit is unlocked.
// Set to false to lock sharing again (e.g. during maintenance) without removing the UI.
export const STORE_PAGES_LIVE = true;

/**
 * This site's one public address. CLIENT_URL on the server takes a comma-separated list, so if a
 * list ends up here too, the first address is used: a store link must never contain two.
 */
export function siteUrl(): string {
  const first = (process.env.NEXT_PUBLIC_SITE_URL ?? "").split(",").map((s) => s.trim()).find(Boolean);
  return (first ?? "https://mindvill.com").replace(/\/+$/, "");
}

// Store pages live at /creator/<store> (Addendum A §2). Old /<store> links redirect there.

/** "/creator/ada-books" */
export function storePath(slug: string): string {
  return `/creator/${slug}`;
}

/** "/creator/ada-books/budget-planner" */
export function productPath(storeSlug: string, productSlug: string): string {
  return `${storePath(storeSlug)}/${productSlug}`;
}

/** Full public link to a store, e.g. https://mindvill.com/creator/ada-books */
export function storeUrl(slug: string): string {
  return `${siteUrl()}${storePath(slug)}`;
}

/** Full public link to a product */
export function productUrl(storeSlug: string, productSlug: string): string {
  return `${siteUrl()}${productPath(storeSlug, productSlug)}`;
}
