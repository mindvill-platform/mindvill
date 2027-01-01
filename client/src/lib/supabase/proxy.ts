import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "./config";

// Pages that need a signed-in user
const PROTECTED_PREFIXES = ["/dashboard", "/reset-password", "/library", "/admin", "/learn"];
// Pages a signed-in user has no reason to see
const AUTH_PAGES = ["/login", "/signup"];

function matches(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Refreshes the Supabase session cookie and guards protected pages. Runs on every request. */
export async function updateSession(request: NextRequest) {
  const { url, key } = getSupabaseConfig();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        // Stops CDNs from caching a response that carries someone's session
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });

  // Must run first: verifies the token and refreshes it if it has expired.
  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims);
  const { pathname, search } = request.nextUrl;

  // The Academy has a public side at /academy. A lesson link works for whoever opens it.
  if (!isSignedIn && request.method === "GET" && matches(pathname, "/dashboard/academy")) {
    return redirectKeepingCookies(new URL(pathname.slice("/dashboard".length), request.url), response);
  }
  if (isSignedIn && matches(pathname, "/academy")) {
    return redirectKeepingCookies(new URL(`/dashboard${pathname}`, request.url), response);
  }

  // A community has a front door anyone can see; the list of your own needs you
  if (!isSignedIn && (pathname === "/community" || PROTECTED_PREFIXES.some((p) => matches(pathname, p)))) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname + search);
    return redirectKeepingCookies(loginUrl, response);
  }

  if (isSignedIn && AUTH_PAGES.includes(pathname)) {
    return redirectKeepingCookies(new URL("/dashboard", request.url), response);
  }

  return response;
}

// A redirect must carry any refreshed session cookies, or the user gets logged out.
function redirectKeepingCookies(to: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(to);
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  const cacheControl = from.headers.get("cache-control");
  if (cacheControl) redirect.headers.set("cache-control", cacheControl);
  return redirect;
}
