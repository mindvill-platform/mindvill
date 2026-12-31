"use client";

import Link from "next/link";
import { dismissReportAction, removeReportedAction } from "@/app/community/actions";
import type { Report } from "@/lib/community";
import { card, primary, problem, secondary } from "@/lib/looks";
import { useAct } from "@/lib/use-act";
import { MemberMenu } from "./member-menu";
import { Avatar } from "./person";
import type { Room } from "./room";
import { Ago } from "./time";

export function ReportCard({ room, report: r }: { room: Room; report: Report }) {
  const { pending, error, run } = useAct();
  const about = r.commentId ? { commentId: r.commentId } : { postId: r.postId };
  return (
    <article className={`${card} p-5`}>
      <div className="flex items-center gap-3">
        <Avatar person={r.author} size="sm" />
        <p className="min-w-0 flex-1 truncate"><strong className="font-semibold">{r.author.name}</strong> <span className="text-sm text-dust">{r.commentId ? "wrote a comment" : "wrote a post"}</span></p>
        <MemberMenu room={room} member={{ ...r.author, state: r.author.status === "banned" ? "banned" : r.author.status === "removed" ? "removed" : "active", me: r.author.id === room.me.id }} />
      </div>
      <blockquote className="mt-3 whitespace-pre-line rounded-xl bg-sand/35 p-4 leading-relaxed [overflow-wrap:anywhere]">{!r.commentId && r.title && <strong className="block font-semibold">{r.title}</strong>}<span className="line-clamp-6">{r.text}</span></blockquote>
      <p className="mt-3 text-sm text-dust">Reported {r.reasons.length > 1 ? `${r.reasons.length} times, first ` : ""}<Ago at={r.createdAt} />:</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">{r.reasons.map((reason, i) => <li key={i} className="[overflow-wrap:anywhere]">{reason}</li>)}</ul>
      {error && <p role="alert" className={`${problem} mt-3`}>{error}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" disabled={pending} onClick={() => run(() => removeReportedAction(room.slug, about))} className={primary}>Delete it</button>
        <button type="button" disabled={pending} onClick={() => run(() => dismissReportAction(room.slug, about))} className={secondary}>It’s fine, keep it</button>
        <Link href={`/community/${room.slug}/posts/${r.postId}${r.commentId ? `#c-${r.commentId}` : ""}`} className="px-2 text-sm font-semibold text-accent">See it in place</Link>
      </div>
    </article>
  );
}
