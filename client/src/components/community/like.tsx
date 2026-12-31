"use client";

import { useOptimistic, useState, useTransition } from "react";
import { likeAction } from "@/app/community/actions";
import { HeartIcon } from "@/components/dashboard/icons";
import type { Room } from "./room";

/** The heart fills at once, and goes back if it didn't save */
export function Like({ room, what, liked, likes, mine }: { room: Room; what: { post: string } | { comment: string }; liked: boolean; likes: number; mine: boolean }) {
  const [saved, setSaved] = useState({ liked, likes });
  const [now, show] = useOptimistic(saved);
  const [busy, start] = useTransition();
  const press = () =>
    start(async () => {
      const next = !saved.liked;
      show({ liked: next, likes: saved.likes + (next ? 1 : -1) });
      const done = await likeAction(room.slug, what, next).catch(() => null);
      if (done?.ok) start(() => setSaved(done.data));
    });
  const look = `inline-flex h-9 min-w-9 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold ${now.liked ? "text-[#d0395b]" : "text-dust"}`;
  const heart = <HeartIcon width={19} height={19} fill={now.liked ? "currentColor" : "none"} className={now.liked ? "animate-[pop_.25s_ease-out]" : ""} />;
  const text = <span className="tabular">{now.likes > 0 ? now.likes : ""}</span>;
  const label = `${now.likes} ${now.likes === 1 ? "like" : "likes"}`;
  // Their own post, or a read-only community: just the number
  if (room.readOnly || mine) return <span className={look} title={label}><span className="sr-only">{label}</span><span aria-hidden="true" className="contents">{heart}{text}</span></span>;
  return <button type="button" disabled={busy} aria-pressed={now.liked} aria-label={`Like, ${label}`} onClick={press} className={`${look} hover:bg-sand/50`}>{heart}{text}</button>;
}
