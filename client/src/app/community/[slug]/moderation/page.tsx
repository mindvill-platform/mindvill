import type { Metadata } from "next";
import Link from "next/link";
import { ReportCard } from "@/components/community/report-card";
import { roomOf } from "@/components/community/room";
import { Ago } from "@/components/community/time";
import { apiFetch } from "@/lib/api";
import { getInside, roomApi, type LogEntry, type Report } from "@/lib/community";

export const metadata: Metadata = { title: "Reports", robots: { index: false } };

function sentence({ actor, action, target, details }: LogEntry) {
  const who = target ?? "someone";
  switch (action) {
    case "delete_post": return `${actor} deleted a post by ${who}: “${details}”`;
    case "delete_comment": return `${actor} deleted a comment by ${who}: “${details}”`;
    case "dismiss_report": return `${actor} kept something that was reported: “${details}”`;
    case "remove": return `${actor} removed ${who}`;
    case "ban": return `${actor} banned ${who}`;
    case "unban": return `${actor} let ${who} back`;
    case "promote": return `${actor} made ${who} a moderator`;
    case "demote": return `${actor} stopped ${who} being a moderator`;
    default: return `${actor}: ${action}`;
  }
}

export default async function ModerationPage({ params }: PageProps<"/community/[slug]/moderation">) {
  const { slug } = await params;
  const door = await getInside(slug);
  if (!door) return null;
  if (!door.staff) return <p className="rounded-2xl border border-dashed border-sand p-10 text-center text-dust">Only the host and moderators can see this page.</p>;
  const { reports, log } = await apiFetch<{ reports: Report[]; log: LogEntry[] }>(roomApi(slug, "/moderation"));
  const room = roomOf(slug, door);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/community/${slug}/members`} className="text-sm font-semibold text-accent">← Members</Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Reports</h1>
      {reports.length ? <ul className="mt-5 space-y-4">{reports.map((r) => <li key={r.commentId ?? r.postId}><ReportCard room={room} report={r} /></li>)}</ul>
        : <p className="mt-5 rounded-2xl border border-dashed border-sand p-8 text-center text-dust">All clear. Things members report show here.</p>}
      {log.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">What’s been done</h2>
          <ul className="mt-2 divide-y divide-sand">{log.map((l) => <li key={l.id} className="flex justify-between gap-5 py-3"><span className="min-w-0 [overflow-wrap:anywhere]">{sentence(l)}</span><span className="shrink-0 text-sm text-dust"><Ago at={l.createdAt} /></span></li>)}</ul>
        </section>
      )}
    </div>
  );
}
