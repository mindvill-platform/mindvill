import { NextResponse, type NextRequest } from "next/server";
import { apiFetch } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { roomApi, type LiveEvent } from "@/lib/community";
import { calendarFile } from "@/lib/event-links";
import { siteUrl } from "@/lib/site";

/** The API only lists events, with their links, to people in the community */
export async function GET(request: NextRequest, { params }: RouteContext<"/community/[slug]/events/[event]/calendar.ics">) {
  await getCurrentUser();
  const { slug, event: id } = await params;
  const page = `/community/${encodeURIComponent(slug)}/events`;
  const event = await apiFetch<{ upcoming: LiveEvent[] }>(roomApi(slug, "/events")).then((r) => r.upcoming.find((e) => e.id === id), () => undefined);
  if (!event) return NextResponse.redirect(new URL(page, request.nextUrl.origin), 303);
  return new NextResponse(calendarFile(event, siteUrl() + page, new Date()), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="event.ics"', "Cache-Control": "private, no-store" },
  });
}
