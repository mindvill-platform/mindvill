import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { legacyStorePath } from "@/lib/legacy-store-redirect";

export async function proxy(request: NextRequest) {
  // Old store links (mindvill.com/<store>) → mindvill.com/creator/<store>
  const moved = legacyStorePath(request.nextUrl.pathname);
  if (moved) {
    const to = request.nextUrl.clone();
    to.pathname = moved;
    return NextResponse.redirect(to, 308);
  }
  return updateSession(request);
}

export const config = {
  // Everything except static files and images
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
