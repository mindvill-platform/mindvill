// Store links: mindvill.com/creator/<slug> (old mindvill.com/<slug> links redirect there)

export const SLUG_MIN = 3;
export const SLUG_MAX = 30;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Paths the app uses (or will) and names that could mislead buyers
const RESERVED = new Set([
  "about", "academy", "account", "admin", "api", "app", "auth", "billing", "blog", "cart", "checkout",
  "contact", "dashboard", "docs", "download", "downloads", "explore", "faq", "forgot-password",
  "help", "home", "legal", "library", "login", "logout", "mindvill", "new", "official", "orders",
  "pay", "payment", "payments", "payout", "payouts", "pricing", "privacy", "products", "profile",
  "refund", "refunds", "register", "reset-password", "search", "security", "sell", "settings",
  "signin", "signup", "staff", "status", "store", "stores", "support", "team", "terms", "www",
  "check-email", "paystack", "flutterwave", "creator", "creators", "monnify", "learn", "community", "communities", "courses", "events", "unsubscribe",
]);

/** Turns a store name into a suggested slug: "Ada's Books & Co" → "adas-books-co" */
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

/** Returns why a slug can't be used, or null if its format is fine. Does not check availability. */
export function slugProblem(slug: string): string | null {
  if (slug.length < SLUG_MIN) return `Use at least ${SLUG_MIN} characters`;
  if (slug.length > SLUG_MAX) return `Use ${SLUG_MAX} characters or fewer`;
  if (!SLUG_PATTERN.test(slug)) return "Use lowercase letters, numbers and single hyphens only";
  if (RESERVED.has(slug)) return "This link is reserved. Try another one";
  return null;
}
