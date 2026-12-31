import type { ReactNode } from "react";
import { brand } from "@/lib/brand";

// Course covers. The patterns come from adire, the indigo cloth made in Abeokuta and Osogbo: tied rings,
// combed waves, leaves and diamonds, in our own blues. They stay the same in light and dark mode, like a printed book.
const NAVY = "#0b1230", BLUE = "#315cff", DEEP = "#1f3db0", PALE = "#dfe6fb", BRASS = "#d9ab5b";
const cells = (cols: number, rows: number) => Array.from({ length: cols * rows }, (_, i) => [i % cols, Math.floor(i / cols)] as const);

const ART: { ground: string; art: ReactNode }[] = [
  { ground: NAVY, art: cells(3, 4).map(([x, y]) => (
    <g key={`${x}${y}`} fill="none" stroke={PALE} transform={`translate(${20 + x * 40} ${20 + y * 40})`}>
      <circle r="17" strokeWidth="1.6" strokeDasharray="1.6 3.7" strokeLinecap="round" /><circle r="12" strokeWidth="1.4" /><circle r="7.5" strokeWidth="1.4" strokeDasharray="1.4 3" strokeLinecap="round" />
      <circle r="2.8" stroke="none" fill={(x + y) % 3 === 1 ? BRASS : PALE} />
    </g>
  )) },
  { ground: PALE, art: cells(4, 5).map(([x, y]) => (
    <g key={`${x}${y}`} transform={`translate(${15 + x * 30} ${16 + y * 32}) rotate(${(x + y) % 2 ? 45 : -45})`}>
      <path d="M0-17C10-8 10 8 0 17-10 8-10-8 0-17z" fill={(x * 2 + y) % 5 === 0 ? BLUE : NAVY} /><path d="M0-12V12M0-4l4-3M0-4l-4-3M0 3l4-3M0 3l-4-3" stroke={PALE} strokeWidth="1.1" fill="none" />
    </g>
  )) },
  { ground: BLUE, art: cells(1, 14).map(([, y]) => (
    <path key={y} d={`M-10 ${y * 12 + 4}${" q7.5 -11 15 0 t15 0".repeat(5)}`} fill="none" stroke={y % 4 === 1 ? NAVY : "#fff"} strokeWidth={y % 4 === 1 ? 4.5 : 1.7} />
  )) },
  { ground: "#1a2452", art: cells(3, 4).map(([x, y]) => (
    <g key={`${x}${y}`} transform={`translate(${20 + x * 40} ${20 + y * 40}) rotate(45)`} fill="none" stroke={PALE}>
      <path d="M-13-13h26v26h-26z" strokeWidth="1.5" /><path d="M-8.5-8.5h17v17h-17z" fill={(x + y) % 2 ? BLUE : NAVY} strokeWidth="1.2" /><path d="M-3-3h6v6h-6z" fill={BRASS} stroke="none" />
    </g>
  )) },
  { ground: "#eef1fa", art: cells(4, 6).map(([x, y]) => (
    <g key={`${x}${y}`} transform={`translate(${x * 30} ${y * 27})`}>
      <path d={(x + y) % 2 ? "M0 27 15 0l15 27z" : "M0 0h30L15 27z"} fill={(x + 2 * y) % 5 === 1 ? DEEP : BLUE} /><circle cx="15" cy={(x + y) % 2 ? 18 : 9} r="2.6" fill="#eef1fa" />
    </g>
  )) },
  { ground: DEEP, art: cells(4, 5).map(([x, y]) => (
    <g key={`${x}${y}`} transform={`translate(${15 + x * 30} ${16 + y * 32})`} stroke={PALE} strokeWidth="1.7" strokeLinecap="round">
      {[0, 45, 90, 135].map((a) => <path key={a} d="M0-11V-5M0 5v6" transform={`rotate(${a})`} />)}<circle r="2.6" stroke="none" fill={(x + y) % 3 === 0 ? BRASS : "#fff"} />
    </g>
  )) },
];
const pick = (index: number) => ART[index % ART.length]!;

/** Just the pattern, cropped to whatever shape it's given */
export function CoverArt({ index, className = "" }: { index: number; className?: string }) {
  const { ground, art } = pick(index);
  return (
    <svg viewBox="0 0 120 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={className} style={{ background: ground }}>
      {art}
    </svg>
  );
}

/** A course as a book. index: its place in the Academy, so courses next to each other don't look the same. */
export function CourseCover({ index, title, className = "" }: { index: number; title: string; className?: string }) {
  return (
    <div aria-hidden="true" className={`@container relative aspect-[3/4] overflow-hidden rounded-r-md rounded-l-[3px] shadow-[0_10px_24px_-10px_rgba(11,18,48,.55)] outline-1 outline-white/20 ring-1 ring-black/10 ${className}`}>
      <CoverArt index={index} className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-x-0 bottom-0 flex min-h-[46%] flex-col justify-between gap-[5cqw] bg-snow px-[9cqw] pb-[7cqw] pt-[8cqw] text-coal">
        <p className="line-clamp-4 font-headline text-[11.5cqw] leading-[1.06]">{title}</p>
        <p className="text-[5.6cqw] font-semibold leading-none text-[#4b5675]">{brand.name} Academy</p>
      </div>
      <span className="absolute inset-y-0 left-0 w-[4%] bg-gradient-to-r from-black/25 to-transparent" />
    </div>
  );
}

/** Up to three covers, fanned out like books in a hand */
export function CoverFan({ courses, className = "" }: { courses: { index: number; title: string }[]; className?: string }) {
  const shown = courses.slice(0, 3);
  const at = shown.length === 1 ? ["rotate-3"] : shown.length === 2 ? ["-rotate-6 -mr-[14%]", "rotate-6"] : ["-rotate-9 translate-y-[4%] -mr-[16%]", "z-10 -translate-y-[3%]", "rotate-9 translate-y-[4%] -ml-[16%]"];
  return (
    <div aria-hidden="true" className={`flex justify-center ${className}`}>
      {shown.map((c, i) => <CourseCover key={c.index} index={c.index} title={c.title} className={`w-[42%] animate-[pop_.6s_cubic-bezier(.2,.7,.2,1)_both] ${at[i]}`} />)}
    </div>
  );
}
