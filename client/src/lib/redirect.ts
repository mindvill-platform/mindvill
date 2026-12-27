/**
 * Only allow redirects to our own pages. Stops links like
 * /login?next=https://evil.com from sending users to another site after login.
 */
export function safeNext(next: unknown, fallback = "/dashboard"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

/** The ?next= inside an address such as https://www.mindvill.com/auth/callback?next=/library. Check it with safeNext. */
export function nextFrom(url: string | null): string | null {
  if (!url || !URL.canParse(url)) return null;
  return new URL(url).searchParams.get("next");
}
