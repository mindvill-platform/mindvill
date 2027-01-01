import type { Metadata } from "next";
import { Events } from "@/components/community/events";
import { roomOf } from "@/components/community/room";
import { apiFetch } from "@/lib/api";
import { getInside, roomApi, type LiveEvent } from "@/lib/community";

export const metadata: Metadata = { title: "Events", robots: { index: false } };

export default async function EventsPage({ params }: PageProps<"/community/[slug]/events">) {
  const { slug } = await params;
  const door = await getInside(slug);
  if (!door) return null;
  return <Events room={roomOf(slug, door)} {...await apiFetch<{ upcoming: LiveEvent[]; past: LiveEvent[] }>(roomApi(slug, "/events"))} />;
}
