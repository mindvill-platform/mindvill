import { brand } from "@/lib/brand";

/** The folded "M" from the brand artwork, redrawn so it stays sharp at any size */
export function LogoMark({ className = "", id = "mv" }: { className?: string; id?: string }) {
  return (
    <svg viewBox="100 112 456 380" fill="none" stroke={`url(#${id})`} strokeWidth="27" strokeLinejoin="miter" strokeMiterlimit="6" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={id} x1="110" y1="130" x2="545" y2="480" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4fc3d9" /><stop offset=".52" stopColor="#5b82ff" /><stop offset="1" stopColor="#f57f62" />
        </linearGradient>
      </defs>
      <path pathLength="100" d="M224 398 126 466V206l202 134 202-134v260l-98-68" />
      <path pathLength="100" d="M205 214v-72l123 88 123-88v72" />
      <path pathLength="100" d="M205 306v42l123 76 123-76v-42" />
    </svg>
  );
}

/** Mark and name. The artwork lights up the second half of "MINDVILL"; another brand name stays plain. */
export function Logo({ onDark = false, className = "", id }: { onDark?: boolean; className?: string; id?: string }) {
  const name = brand.name.toUpperCase();
  const split = name === "MINDVILL" ? 4 : name.length;
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark id={id} className="h-7 w-auto" />
      <span role="text" aria-label={brand.name} className={`font-headline text-[1.35rem] font-extrabold leading-none tracking-[-0.01em] ${onDark ? "text-white" : "text-night"}`}>
        {name.slice(0, split)}
        <span className={onDark ? "text-lit" : "text-inked"}>{name.slice(split)}</span>
      </span>
    </span>
  );
}
