"use client";

import { useState } from "react";
import { PlayIcon } from "@/components/dashboard/icons";

/** url is a player address the server has checked (videoEmbed in server/src/lib/lesson.ts) */
function autoplay(url: string) {
  const u = new URL(url);
  const youtube = u.hostname === "www.youtube-nocookie.com";
  u.searchParams.set("autoplay", youtube || u.hostname === "player.vimeo.com" ? "1" : "true");
  if (youtube) u.searchParams.set("rel", "0"); // suggest only the same channel's videos at the end
  return u.toString();
}

/** The video player only loads once someone presses play, so reading a lesson doesn't use up data. */
export function LessonVideo({ url, title }: { url: string; title: string }) {
  const [playing, setPlaying] = useState(false);
  return (
    <div className="aspect-video overflow-hidden rounded-[1.5rem] bg-forest">
      {playing ? (
        <iframe
          src={autoplay(url)}
          title={title}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="h-full w-full"
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} className="flex h-full w-full flex-col items-center justify-center gap-3 text-cream hover:bg-forest-soft">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-white"><PlayIcon width={28} height={28} /></span>
          <span className="font-semibold">Play the video</span>
        </button>
      )}
    </div>
  );
}
