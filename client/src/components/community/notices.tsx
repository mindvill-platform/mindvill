"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readNoticesAction } from "@/app/community/actions";
import { CalendarIcon, ChatIcon, MegaphoneIcon, TrophyIcon } from "@/components/dashboard/icons";
import type { Notice } from "@/lib/community";
import { card } from "@/lib/looks";
import { Ago } from "./time";

const ICONS = { reply: ChatIcon, comment: ChatIcon, announcement: MegaphoneIcon, event: CalendarIcon, level: TrophyIcon };

/** Opening the page marks them all as read. The new ones keep their dot until you leave. */
export function Notices({ slug, notices }: { slug: string; notices: Notice[] }) {
  const [fresh] = useState(() => new Set(notices.filter((n) => !n.read).map((n) => n.id)));
  const any = fresh.size > 0;
  useEffect(() => { if (any) void readNoticesAction(slug); }, [any, slug]);
  const to = (n: Notice) => (n.postId ? `/community/${slug}/posts/${n.postId}${n.commentId ? `#c-${n.commentId}` : ""}` : `/community/${slug}/${n.kind === "event" ? "events" : "leaderboard"}`);
  if (!notices.length) return <p className="mt-5 rounded-2xl border border-dashed border-sand p-10 text-center text-dust">Nothing yet. Replies to you, announcements and event reminders show here.</p>;
  return (
    <ul className={`${card} mt-5 divide-y divide-sand overflow-hidden`}>
      {notices.map((n) => {
        const Icon = ICONS[n.kind];
        return (
          <li key={n.id}>
            <Link href={to(n)} className={`flex items-start gap-4 p-4 hover:bg-sand/30 ${fresh.has(n.id) ? "bg-accent/6" : ""}`}>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent/10 text-accent"><Icon width={19} height={19} /></span>
              <span className="min-w-0 flex-1"><span className="block leading-snug [overflow-wrap:anywhere]">{n.text}</span><span className="text-sm text-dust"><Ago at={n.createdAt} /></span></span>
              {fresh.has(n.id) && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-brand"><span className="sr-only">New</span></span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
