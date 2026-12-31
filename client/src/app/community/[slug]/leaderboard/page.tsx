import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, Beads, RoleTag } from "@/components/community/person";
import { apiFetch } from "@/lib/api";
import { getInside, roomApi, type Board, type Period } from "@/lib/community";
import { card } from "@/lib/looks";

export const metadata: Metadata = { title: "Levels", robots: { index: false } };

const PERIODS: [Period, string][] = [["7d", "7 days"], ["30d", "30 days"], ["all", "All time"]];
const points = (n: number) => `${n.toLocaleString("en-NG")} ${n === 1 ? "point" : "points"}`;

export default async function LeaderboardPage({ params, searchParams }: PageProps<"/community/[slug]/leaderboard">) {
  const { slug } = await params;
  const asked = (await searchParams).period;
  const door = await getInside(slug);
  if (!door) return null;
  if (!door.community.leaderboard) return <p className="rounded-2xl border border-dashed border-sand p-10 text-center text-dust">Levels are turned off in this community.</p>;
  const period = PERIODS.find(([p]) => p === asked)?.[0] ?? "7d";
  const { top, me, levels } = await apiFetch<Board>(roomApi(slug, `/leaderboard?period=${period}`));
  const { standing } = me;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
      <div className="min-w-0 space-y-6">
        <section className="rounded-3xl bg-night p-6 text-white dark:bg-forest sm:p-8">
          <div className="flex items-center gap-5">
            <Avatar person={{ id: door.me.id, name: door.me.name, level: standing.level }} size="lg" />
            <div className="min-w-0"><p className="text-white/75">Level {standing.level}</p><h1 className="font-headline text-3xl leading-tight [overflow-wrap:anywhere] sm:text-4xl">{standing.name}</h1></div>
          </div>
          <Beads level={standing.level} names={levels.map((l) => l.name)} className="mt-7" />
          <p className="mt-5 text-white/85">
            {standing.toNext === null ? `You have ${points(standing.points)} and reached the top level.` : `You have ${points(standing.points)}. ${points(standing.toNext)} more to become ${levels[standing.level]?.name}.`} Every like from another member is a point.
          </p>
        </section>
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">Most helpful</h2>
            <nav aria-label="How far back" className="flex gap-1 rounded-full bg-sand/50 p-1 text-sm font-semibold">
              {PERIODS.map(([p, label]) => <Link key={p} href={`/community/${slug}/leaderboard?period=${p}`} scroll={false} aria-current={p === period ? "page" : undefined} className={`grid h-9 place-items-center rounded-full px-4 ${p === period ? "bg-paper shadow-sm" : "text-dust"}`}>{label}</Link>)}
            </nav>
          </div>
          {top.length ? (
            <ol className={`${card} mt-4 divide-y divide-sand overflow-hidden`}>
              {top.map((p) => (
                <li key={p.id} className={`flex items-center gap-4 p-4 ${p.me ? "bg-accent/8" : ""}`}>
                  <span className={`tabular grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${p.rank === 1 ? "bg-[#d9ab5b] text-[#0b1230]" : p.rank <= 3 ? "bg-sand" : "text-dust"}`}>{p.rank}</span>
                  <Avatar person={p} />
                  <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate font-semibold">{p.name}</span><RoleTag role={p.role} /></span><span className="block text-sm text-dust">{p.levelName}</span></span>
                  <span className="tabular shrink-0 text-sm font-semibold">{points(p.points)}</span>
                </li>
              ))}
            </ol>
          ) : <p className="mt-4 rounded-2xl border border-dashed border-sand p-8 text-center text-dust">No points {period === "all" ? "yet" : "in this time"}. Help someone in the feed and be the first.</p>}
          {me.rank !== null && me.rank > top.length && <p className="mt-3 text-sm text-dust">You’re number {me.rank}, with {points(me.points)}.</p>}
        </section>
      </div>
      <section className={`${card} p-5 lg:sticky lg:top-24`}>
        <h2 className="font-semibold">The nine levels</h2>
        <ol className="mt-3 space-y-0.5">
          {levels.map((l) => (
            <li key={l.level} aria-current={l.level === standing.level ? "step" : undefined} className={`flex items-center gap-3 rounded-xl px-2.5 py-2 ${l.level === standing.level ? "bg-accent/10" : ""}`}>
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${l.level <= standing.level ? "bg-brand text-white" : "bg-sand text-dust"}`}>{l.level}</span>
              <span className={`min-w-0 flex-1 truncate ${l.level <= standing.level ? "font-semibold" : "text-dust"}`}>{l.name}</span>
              <span className="tabular shrink-0 text-sm text-dust">{l.from.toLocaleString("en-NG")}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm text-dust">Some courses open when you reach a level.</p>
      </section>
    </div>
  );
}
