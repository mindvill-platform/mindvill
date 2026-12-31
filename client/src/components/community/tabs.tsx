"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import { BellIcon, BookIcon, CalendarIcon, ChatIcon, PeopleIcon, TrophyIcon } from "@/components/dashboard/icons";

type Tab = { path: string; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> };
const TABS: Tab[] = [
  { path: "", label: "Feed", icon: ChatIcon },
  { path: "/classroom", label: "Courses", icon: BookIcon },
  { path: "/events", label: "Events", icon: CalendarIcon },
  { path: "/members", label: "Members", icon: PeopleIcon },
  { path: "/leaderboard", label: "Levels", icon: TrophyIcon },
];

/** On a laptop the tabs are in the bar at the top. On a phone they're under the thumb. */
export function RoomTabs({ slug, leaderboard, phone = false }: { slug: string; leaderboard: boolean; phone?: boolean }) {
  const path = usePathname();
  const base = `/community/${slug}`;
  const tabs = TABS.filter((t) => leaderboard || t.path !== "/leaderboard");
  const on = (t: Tab) => (t.path ? path.startsWith(base + t.path) : path === base || path.startsWith(`${base}/posts`));
  if (phone) {
    return (
      <nav aria-label="Community" className="fixed inset-x-0 bottom-0 z-20 border-t border-sand bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="flex">
          {tabs.map((t) => (
            <li key={t.path} className="flex-1">
              <Link href={base + t.path} aria-current={on(t) ? "page" : undefined} className={`flex flex-col items-center gap-0.5 pb-2 pt-2 text-[0.7rem] font-semibold ${on(t) ? "text-ink" : "text-dust"}`}>
                <span className={`grid h-7 w-13 place-items-center rounded-full ${on(t) ? "bg-accent/12 text-accent" : ""}`}><t.icon width={20} height={20} /></span>{t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    );
  }
  return (
    <nav aria-label="Community" className="hidden lg:block">
      <ul className="flex gap-1">
        {tabs.map((t) => <li key={t.path}><Link href={base + t.path} aria-current={on(t) ? "page" : undefined} className={`flex h-10 items-center rounded-full px-4 text-[0.94rem] font-semibold ${on(t) ? "bg-accent/10 text-accent" : "text-dust hover:bg-sand/50 hover:text-ink"}`}>{t.label}</Link></li>)}
      </ul>
    </nav>
  );
}

export function Bell({ slug, unread }: { slug: string; unread: number }) {
  const here = usePathname() === `/community/${slug}/notices`;
  return (
    <Link href={`/community/${slug}/notices`} aria-label={unread ? `Notifications, ${unread} new` : "Notifications"} aria-current={here ? "page" : undefined} className="relative grid h-10 w-10 place-items-center rounded-full text-ink/80 hover:bg-sand/60">
      <BellIcon width={21} height={21} />
      {unread > 0 && <span aria-hidden="true" className="absolute right-0.5 top-0.5 grid h-[1.1rem] min-w-[1.1rem] place-items-center rounded-full bg-[#d0395b] px-1 text-[0.65rem] font-bold leading-none text-white">{unread > 9 ? "9+" : unread}</span>}
    </Link>
  );
}
