// Store pages moved from mindvill.com/<store> to mindvill.com/creator/<store> (Addendum A §2).
// Links sellers already shared (WhatsApp, Instagram bios, QR codes) must keep working,
// so the old addresses redirect permanently to the new ones.

// The app's own top-level pages. Anything else with one or two path parts is an old store link.
const APP_ROUTES = new Set([
  "auth", "check-email", "creator", "dashboard", "download", "forgot-password", "library",
  "login", "reset-password", "signup",
  // Next.js internals and files
  "_next", "api", "favicon.ico", "robots.txt", "sitemap.xml",
]);

// Same shape the server allows for store and product slugs
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** "/ada-books" → "/creator/ada-books", "/ada-books/planner" → "/creator/ada-books/planner", else null */
export function legacyStorePath(pathname: string): string | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length < 1 || parts.length > 2) return null;
  if (APP_ROUTES.has(parts[0])) return null;
  if (!parts.every((p) => SLUG.test(p))) return null;
  return `/creator/${parts.join("/")}`;
}
