/** The make-believe store used on the home page: one designer who sells her time and her files */
export const SAMPLE_STORE = { name: "Ada Studio", initials: "AS", slug: "ada-studio", about: "Brand design for small businesses, from Enugu." };

export type Sample = { id: string; kind: "Service" | "Digital product"; title: string; price: number; about: string } & (
  | { kind: "Service"; next: string }
  | { kind: "Digital product"; file: string }
);

export const SAMPLES: Sample[] = [
  { id: "brand-kit", kind: "Service", title: "Logo and brand kit", price: 8_500_000, about: "Three logo ideas, two rounds of changes, and every file your printer will ask for. Ready in 7 days.", next: "Thank you! I’ll send you five short questions on WhatsApp today. You’ll see the first ideas in three days." },
  { id: "templates", kind: "Digital product", title: "Social media template pack", price: 650_000, about: "40 post designs for shops, food businesses and salons. Change the words and colours on your phone.", file: "social-media-templates.zip" },
  { id: "review", kind: "Service", title: "One-hour brand review", price: 2_500_000, about: "A call about your logo, page and prices, with a written list of what to fix first.", next: "Thank you! Pick a time that suits you with the link I’ve sent, and bring your Instagram page along." },
  { id: "invoices", kind: "Digital product", title: "Invoice and quote sheets", price: 350_000, about: "Fill in the job and the sheet works out the deposit, the balance and the total.", file: "invoice-and-quote-sheets.xlsx" },
  { id: "photos", kind: "Service", title: "Edit 20 product photos", price: 3_000_000, about: "Clean backgrounds, true colours and one matching look for your whole shop.", next: "Thank you! Reply to your receipt with your photos. You’ll have them back within 48 hours." },
  { id: "presets", kind: "Digital product", title: "Phone photo presets", price: 500_000, about: "12 presets made for dark skin and indoor light.", file: "phone-photo-presets.zip" },
];

/** Plain shapes in the brand colours. The same in light and dark mode, like a printed cover. */
export function SampleCover({ id, className = "" }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={`block w-full ${className}`}>
      {ART[id]}
    </svg>
  );
}

const NAVY = "#0b1230", BLUE = "#315cff", PALE = "#e3e9fb", BRASS = "#d9ab5b";
const ART: Record<string, React.ReactNode> = {
  "brand-kit": (
    <>
      <path fill={NAVY} d="M0 0h160v120H0z" />
      <g fill="none" stroke="#fff" strokeOpacity=".55"><circle cx="66" cy="60" r="30" /><path d="M66 30h44v60H66z" /><path d="M20 60h120M66 14v92M110 14v92" strokeOpacity=".25" /></g>
      <path fill={BLUE} d="M66 30a30 30 0 0 1 0 60z" /><circle cx="110" cy="30" r="6" fill={BRASS} />
    </>
  ),
  templates: (
    <>
      <path fill={PALE} d="M0 0h160v120H0z" />
      {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={29 + (i % 3) * 36} y={i < 3 ? 23 : 63} width="30" height="34" rx="3" fill={[NAVY, "#fff", BLUE, "#fff", BLUE, NAVY][i]} />)}
      <circle cx="80" cy="38" r="7" fill={BRASS} /><path stroke={NAVY} strokeWidth="2.5" strokeLinecap="round" d="M36 75h16M36 82h10" /><path stroke="#fff" strokeWidth="2.5" strokeLinecap="round" d="M108 75h16M108 82h9" />
    </>
  ),
  review: (
    <>
      <path fill={BLUE} d="M0 0h160v120H0z" />
      <circle cx="64" cy="60" r="32" fill="#fff" /><circle cx="98" cy="60" r="32" fill={NAVY} /><path fill={BRASS} d="M81 32.9a32 32 0 0 1 0 54.2 32 32 0 0 1 0-54.2z" />
    </>
  ),
  invoices: (
    <>
      <path fill="#eceff6" d="M0 0h160v120H0z" />
      <path fill="#fff" d="M46 18h68v102H46z" /><path stroke={NAVY} strokeWidth="3" d="M56 32h26" /><path stroke="#c3cbe0" strokeWidth="2.5" d="M56 46h48M56 56h48M56 66h48" /><path fill={BLUE} d="M80 78h24v12H80z" /><circle cx="101" cy="31" r="5" fill={BRASS} />
    </>
  ),
  photos: (
    <>
      <path fill="#1a2452" d="M0 0h160v120H0z" />
      <path fill={PALE} d="M42 26h76v68H42z" /><path fill={BLUE} d="M42 94 70 58l18 20 10-10 20 26z" /><circle cx="98" cy="46" r="8" fill={BRASS} />
      <path fill="none" stroke="#fff" strokeWidth="2" d="M34 34V18h16M126 34V18h-16M34 86v16h16M126 86v16h-16" />
    </>
  ),
  presets: (
    <>
      <path fill="#f1e6d2" d="M0 0h160v120H0z" />
      {[0, 1, 2].map((i) => <g key={i}><circle cx={44 + i * 36} cy="60" r="26" fill={[BRASS, "#8a5a2b", NAVY][i]} fillOpacity=".92" /></g>)}
      <path stroke="#fff" strokeOpacity=".7" d="M80 22v76" />
    </>
  ),
};
