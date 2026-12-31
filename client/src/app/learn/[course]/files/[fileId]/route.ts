import { NextResponse, type NextRequest } from "next/server";
import { apiFetch } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

/** GET /learn/<course>/files/<file>: the API checks they can open the course, then gives a short-lived link */
export async function GET(request: NextRequest, { params }: RouteContext<"/learn/[course]/files/[fileId]">) {
  await getCurrentUser();
  const { course, fileId } = await params;
  const path = `/learn/${encodeURIComponent(course)}`;
  try {
    const { url } = await apiFetch<{ url: string }>(`${path}/files/${encodeURIComponent(fileId)}`, { method: "POST" });
    const res = NextResponse.redirect(url, 303);
    res.headers.set("Cache-Control", "private, no-store");
    res.headers.set("Referrer-Policy", "no-referrer");
    return res;
  } catch (error) {
    console.error("[learn] Couldn't open a file:", error);
    return NextResponse.redirect(new URL(`${path}?error=file`, request.nextUrl.origin), 303);
  }
}
