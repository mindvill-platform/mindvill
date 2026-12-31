import type { Inside, Role } from "@/lib/community";

/** What the pages inside a community need to know about it and the person looking */
export type Room = { slug: string; name: string; staff: boolean; owner: boolean; readOnly: boolean; me: { id: string; name: string; role: Role; level: number; levelName: string } };

export const roomOf = (slug: string, d: Inside): Room => ({
  slug, name: d.community.name, staff: d.staff, owner: d.owner, readOnly: d.readOnly,
  me: { id: d.me.id, name: d.me.name, role: d.me.role, level: d.me.standing.level, levelName: d.me.standing.name },
});
