import type { Metadata } from "next";
import { MySettings } from "@/components/community/my-settings";
import { getInside } from "@/lib/community";
import { longDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Your settings", robots: { index: false } };

export default async function MySettingsPage({ params }: PageProps<"/community/[slug]/settings">) {
  const { slug } = await params;
  const door = await getInside(slug);
  if (!door) return null;
  const { me, community } = door;
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">You in {community.name}</h1>
      <p className="mt-1 text-dust">Joined {longDate.format(new Date(me.joinedAt))}{me.expiresAt && `. Your place lasts until ${longDate.format(new Date(me.expiresAt))}`}.</p>
      <MySettings slug={slug} me={me} community={{ name: community.name, free: community.access === "free" }} />
    </div>
  );
}
