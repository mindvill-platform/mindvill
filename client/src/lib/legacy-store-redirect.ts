// Store pages moved from mindvill.com/<store> to mindvill.com/creator/<store> (Addendum A §2).
// Links sellers already shared (WhatsApp, Instagram bios, QR codes) must keep working,
// so the old addresses redirect permanently to the new ones.

// Never redirected: the app's own top-level pages, plus every name stores can't take
// (mirrors RESERVED in server/src/lib/slug.ts). A new top-level page (like /admin) must be
// in one of these lists, or the proxy would send it to /creator/<page>.
const APP_ROUTES = new Set([
  "academy", "admin", "auth", "check-email", "creator", "dashboard", "download", "forgot-password", "library", "learn", "community", "communities", "unsubscribe",
  "login", "reset-password", "signup",
  // Reserved store names: pages the app has or will have
  "about", "account", "api", "app", "billing", "blog", "cart", "checkout", "contact", "creators", "docs",
  "downloads", "explore", "faq", "help", "home", "legal", "logout", "mindvill", "new", "official", "orders",
  "pay", "payment", "payments", "payout", "payouts", "pricing", "privacy", "products", "profile", "refund",
  "refunds", "register", "search", "security", "sell", "settings", "signin", "staff", "status", "store",
  "stores", "support", "team", "terms", "www", "paystack", "flutterwave", "monnify",
  // Next.js internals and files
  "_next", "favicon.ico", "robots.txt", "sitemap.xml",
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
