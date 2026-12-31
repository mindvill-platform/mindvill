import { NextResponse, type NextRequest } from "next/server";
import { apiRaw } from "@/lib/api";

type Context = RouteContext<"/unsubscribe/[token]/now">;

/** The "Unsubscribe" button that Gmail and others put beside the sender's name presses this for them */
export async function POST(_request: NextRequest, { params }: Context) {
  const { token } = await params;
  const res = await apiRaw(`/unsubscribe/${encodeURIComponent(token)}`, { method: "PUT", body: JSON.stringify({ emailReplies: false, emailAnnouncements: false, emailEvents: false }) });
  return new NextResponse(null, { status: res.ok ? 200 : res.status === 404 ? 404 : 502 });
}

/** Opened in a browser instead: nothing changes until they choose */
export async function GET(request: NextRequest, { params }: Context) {
  return NextResponse.redirect(new URL(`/unsubscribe/${encodeURIComponent((await params).token)}`, request.nextUrl.origin), 303);
}
