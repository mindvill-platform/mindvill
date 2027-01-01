import type { Metadata } from "next";
import Link from "next/link";
import { ShareDoor } from "@/components/community/front-door";
import { MemberMenu } from "@/components/community/member-menu";
import { Avatar, RoleTag } from "@/components/community/person";
import { roomOf } from "@/components/community/room";
import { SearchIcon } from "@/components/dashboard/icons";
import { apiFetch } from "@/lib/api";
import { getInside, roomApi, type Member, type MemberFilter } from "@/lib/community";
import { longDate } from "@/lib/dates";
import { card, small } from "@/lib/looks";

export const metadata: Metadata = { title: "Members", robots: { index: false } };

const FILTERS: Record<MemberFilter, string> = { active: "In the community", expired: "Time ended", removed: "Removed or left", banned: "Banned" };

export default async function MembersPage({ params, searchParams }: PageProps<"/community/[slug]/members">) {
  const { slug } = await params;
  const query = await searchParams;
  const door = await getInside(slug);
  if (!door) return null;
  const room = roomOf(slug, door);
  const search = (typeof query.q === "string" ? query.q : "").trim().slice(0, 60);
  const filter: MemberFilter = room.staff && typeof query.filter === "string" && query.filter in FILTERS ? (query.filter as MemberFilter) : "active";
  const page = Math.min(Math.max(Math.trunc(Number(query.page)) || 0, 0), 5000);
  const { total, more, members } = await apiFetch<{ total: number; more: boolean; members: Member[] }>(roomApi(slug, `/members?${new URLSearchParams({ search, filter, page: String(page) })}`));
  const to = (changes: { filter?: string; page?: number }) => {
    const next = new URLSearchParams({ ...(search ? { q: search } : {}), ...((changes.filter ?? filter) !== "active" ? { filter: changes.filter ?? filter } : {}), ...(changes.page ? { page: String(changes.page) } : {}) });
    return `/community/${slug}/members${next.size ? `?${next}` : ""}`;
  };
  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Members</h1>
        <div className="flex flex-wrap gap-2">
          {room.staff && <Link href={`/community/${slug}/moderation`} className={`${small} h-10`}>Reports</Link>}
          {door.community.published && <ShareDoor slug={slug} name={room.name} />}
        </div>
      </div>
      <form action={`/community/${slug}/members`} role="search" className="mt-5 flex h-12 items-center gap-3 rounded-full border border-sand bg-paper px-5 focus-within:border-accent">
        <SearchIcon className="shrink-0 text-dust" />
        <input key={search} name="q" type="search" defaultValue={search} maxLength={60} aria-label="Find a member" placeholder="Find a member by name" className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-dust" />
        {filter !== "active" && <input type="hidden" name="filter" value={filter} />}
        <button type="submit" className="text-sm font-semibold text-accent">Search</button>
      </form>
      {room.staff && (
        <nav aria-label="Which members" className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
          {(Object.keys(FILTERS) as MemberFilter[]).map((f) => <Link key={f} href={to({ filter: f })} aria-current={f === filter ? "page" : undefined} className={`inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-sm font-semibold ${f === filter ? "border-accent bg-accent/10 text-accent" : "border-sand bg-paper text-dust"}`}>{FILTERS[f]}</Link>)}
        </nav>
      )}
      <p className="mt-5 text-sm text-dust">{total.toLocaleString("en-NG")} {total === 1 ? "person" : "people"}{search && ` matching “${search}”`}</p>
      {members.length > 0 ? (
        <ul className={`${card} mt-2 divide-y divide-sand`}>
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-4 p-4">
              <Avatar person={m} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2"><span className="truncate font-semibold">{m.name}</span>{m.me && <span className="shrink-0 text-sm text-dust">You</span>}<RoleTag role={m.role} /></p>
                <p className="text-sm text-dust">{m.levelName} · Joined {longDate.format(new Date(m.joinedAt))}{m.expiresAt ? ` · ${m.state === "expired" ? "Ended" : "Until"} ${longDate.format(new Date(m.expiresAt))}` : ""}</p>
              </div>
              <MemberMenu room={room} member={m} />
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 rounded-2xl border border-dashed border-sand p-8 text-center text-dust">{search ? "Nobody by that name. Check the spelling." : "Nobody here."}</p>}
      {(page > 0 || more) && (
        <nav aria-label="Pages" className="mt-5 flex justify-between">
          {page > 0 ? <Link href={to({ page: page - 1 })} className={small}>← Back</Link> : <span />}
          {more && <Link href={to({ page: page + 1 })} className={small}>Next →</Link>}
        </nav>
      )}
    </div>
  );
}
