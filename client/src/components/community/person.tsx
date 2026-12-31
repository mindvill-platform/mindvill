import type { Role } from "@/lib/community";

// Our blues, with the brass and leaf from the adire covers. All dark enough for white letters.
const COLOURS = ["#1f3db0", "#0f6b52", "#8a5a10", "#7a2e5d", "#28407a", "#9a3b26", "#14606f", "#4b3a9c"];
const colour = (id: string) => COLOURS[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % COLOURS.length];
const letters = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0]?.toUpperCase()).join("");
const SIZES = { sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-16 w-16 text-xl" };

/** Someone's initials, with their level on the corner */
export function Avatar({ person, size = "md" }: { person: { id: string; name: string; level?: number }; size?: keyof typeof SIZES }) {
  return (
    <span aria-hidden="true" className="relative inline-block shrink-0">
      <span className={`grid place-items-center rounded-full font-semibold text-white ${SIZES[size]}`} style={{ background: colour(person.id) }}>{letters(person.name) || "?"}</span>
      {person.level !== undefined && (
        <span className={`absolute -bottom-1 -right-1 grid place-items-center rounded-full border-2 border-paper bg-brand font-bold leading-none text-white ${size === "lg" ? "h-7 w-7 text-xs" : "h-[1.15rem] w-[1.15rem] text-[0.6rem]"}`}>{person.level}</span>
      )}
    </span>
  );
}

export function RoleTag({ role }: { role: Role }) {
  if (role === "member") return null;
  return <span className="shrink-0 rounded-md bg-accent/10 px-1.5 py-0.5 text-xs font-semibold leading-none text-accent">{role === "owner" ? "Host" : "Moderator"}</span>;
}

/** Nine beads on a string, one for each level. The ones they've reached are filled. */
export function Beads({ level, names, className = "" }: { level: number; names?: string[]; className?: string }) {
  return (
    <span role="img" aria-label={`Level ${level} of 9`} className={`relative flex items-center justify-between ${className}`}>
      <span className="absolute inset-x-1 top-1/2 h-px bg-dust/40" />
      {Array.from({ length: 9 }, (_, i) => {
        const on = i < level;
        return <span key={i} title={names?.[i]} className={`relative rounded-full border-2 ${i % 3 === 1 ? "h-3.5 w-3.5" : "h-4.5 w-4.5"} ${on ? (i === level - 1 ? "border-[#d9ab5b] bg-[#d9ab5b]" : "border-brand bg-brand") : "border-sand bg-paper"}`} />;
      })}
    </span>
  );
}
