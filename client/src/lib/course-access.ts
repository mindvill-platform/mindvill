import { formatNaira } from "./money";

/** Who can open a creator's course. The API decides (services/learning.ts); this is for saying it in words. */
export type CourseAccess = "open" | "purchase" | "members" | "level" | "time" | "product" | "private";

/** What a course asks of people, with the names a page needs to explain it */
export type Ways = {
  access: CourseAccess;
  level: { number: number; name: string; points: number } | null;
  days: number | null;
  community: { name: string; slug: string } | null;
  product: { title: string; slug: string | null } | null;
};
export type Verdict = { allowed: true } | { allowed: false; why: "rule" | "closed" | "waiting"; opensAt?: string };

const LABELS = { open: "Free", members: "Members only", level: "Members only", time: "Members only", product: "Comes with a product", private: "Private" };

/** The few words on a card where a price would be */
export const accessLabel = (access: CourseAccess, price: number) => (access === "purchase" ? formatNaira(price) : LABELS[access]);

export const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/** One sentence: how someone gets into this course */
export function howToGetIn({ access, level, days: wait, community, product }: Ways): string {
  const place = community?.name ?? "the creator’s community";
  switch (access) {
    case "open": return "Open to everyone with a free account.";
    case "purchase": return "Pay once and keep it for good.";
    case "members": return `For members of ${place}.`;
    case "level": return `Opens for members of ${place} at level ${level?.number ?? 2}${level ? `, ${level.name}` : ""}.`;
    case "time": return `Opens ${days(wait ?? 0)} after you join ${place}.`;
    case "product": return product ? `Comes with ${product.title}.` : "Comes with another product.";
    case "private": return "Private. The creator adds people by hand.";
  }
}
