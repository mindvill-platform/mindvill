import type { ComponentType, ReactNode, SVGProps } from "react";
import Image from "next/image";
import Link from "next/link";
import book from "@/assets/book.webp";
import dashboard from "@/assets/dashboard.webp";
import devices from "@/assets/devices.webp";
import { ArrowIcon, BookIcon, ChartIcon, ChatIcon, CopyIcon, DownloadIcon, LayersIcon, LockIcon, PlayIcon, ShareIcon, SparkIcon, UploadIcon } from "@/components/dashboard/icons";
import { Calculator } from "@/components/marketing/calculator";
import { DemoStore } from "@/components/marketing/demo-store";
import { MarketingFooter } from "@/components/marketing/footer";
import { Ideas } from "@/components/marketing/ideas";
import { RotatingWord, Tilt } from "@/components/marketing/motion";
import { MarketingNav } from "@/components/marketing/nav";
import { Steps } from "@/components/marketing/steps";
import { brand } from "@/lib/brand";
import { describeFee } from "@/lib/fee-text";
import { headlineFont } from "@/lib/headline-font";
import { getPublicFees } from "@/lib/public-fees";
import { siteUrl } from "@/lib/site";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

const SELL: { icon: Icon; title: string; body: string; tint: string }[] = [
  { icon: BookIcon, title: "Ebooks and guides", body: "Recipes, how-tos, devotionals, study guides. PDF, EPUB, any format your readers use.", tint: "#dbe8ff" },
  { icon: LayersIcon, title: "Templates", body: "Flyers, CVs, contracts, spreadsheets, Canva designs. Make it once and sell it many times.", tint: "#d9f3f4" },
  { icon: PlayIcon, title: "Audio and video files", body: "Beats, sound packs, sermons, workout videos, recorded classes your buyers can keep.", tint: "#ffe3db" },
  { icon: CopyIcon, title: "Study material", body: "Your own notes, practice questions and worked answers for school and professional exams.", tint: "#e9e4ff" },
  { icon: SparkIcon, title: "Presets and patterns", body: "Photo presets, crochet and sewing patterns, fonts, brushes, printables.", tint: "#fff0dc" },
  { icon: DownloadIcon, title: "Bundles", body: "Put several files in one product, or zip a whole toolkit and sell it at one price.", tint: "#fbe4f0" },
];

const TOOLS: { icon: Icon; title: string; body: string; soon?: boolean }[] = [
  { icon: ShareIcon, title: "Ready to share", body: "One tap to WhatsApp or X, and a QR poster to print for your shop, church or market stall." },
  { icon: LockIcon, title: "Private downloads", body: "Each buyer gets their own link with a daily download limit, so a forwarded link doesn’t go far." },
  { icon: UploadIcon, title: "Bring your products", body: "Already selling on Selar? Upload your products file and they’re added as drafts." },
  { icon: ChartIcon, title: "Clear earnings", body: "See what each sale made after fees, and download a statement for your records." },
  { icon: BookIcon, title: "A library for buyers", body: "Buyers log in with their email and find everything they’ve bought in one place." },
  { icon: ChatIcon, title: "People who reply", body: "Open a ticket from your dashboard and follow it until it’s sorted. A person answers." },
  { icon: SparkIcon, title: "AI product builder", body: "Talk through an idea and get a finished first draft in your store, ready for you to edit.", soon: true },
  { icon: PlayIcon, title: "Creator Academy", body: "Short lessons on making and selling, with video where it helps.", soon: true },
];

export default async function HomePage() {
  const fees = await getPublicFees();
  const host = new URL(siteUrl()).host.replace(/^www\./, "");
  const fee = describeFee({ config: fees.config });

  const FAQ: { q: string; a: ReactNode }[] = [
    { q: "How much does it cost to start?", a: "Nothing. Opening a store and adding products is free. We only charge when you make a sale. Pro, a paid plan with extra tools, is coming later and will be optional." },
    { q: "What are the fees?", a: <>Our platform fee is {fee}. Paystack, who handles the payment, also charges a processing fee, usually {describeFee({ config: fees.processing })}. Both come out of the sale, and you can choose to have your customer pay our fee instead.</> },
    { q: "How do I get my money?", a: <>You add your Nigerian bank account, and Paystack sends your share of each sale to it. {brand.name} never holds your money, so there’s nothing to withdraw. How long it takes depends on Paystack and your bank.</> },
    { q: "Can people outside Nigeria use it?", a: "Prices are in naira and payouts go to Nigerian bank accounts for now. Buyers can open your store from anywhere, and how they can pay depends on what Paystack accepts for their card or bank." },
    { q: "What can’t I sell?", a: <>Leaked exam papers, other people’s work, anything that promises guaranteed income, and a few more. The full list is in our <Link href="/legal/prohibited" className="font-semibold text-brand hover:underline">prohibited products policy</Link>.</> },
    { q: "Do I need a website, or to be good with computers?", a: "No. You can do everything from your phone, and your store gets its own link." },
    { q: "I already sell somewhere else. Can I move?", a: "Yes. If you have your products in a CSV file, such as the one Selar gives you, upload it and we’ll add them as drafts. You then upload the files and publish." },
    { q: "Can I sell courses, memberships or tickets?", a: "Not yet. Today you can sell files that people download, including recorded classes. Courses, memberships, tickets and bookings are planned." },
  ];

  return (
    <div className={`${headlineFont.variable} bg-night`}>
      <MarketingNav />
      <main className="overflow-x-clip [&_h2]:text-balance [&_p]:text-pretty [&_section]:scroll-mt-20">
        {/* Hero */}
        <div className="relative text-white">
          <div className="mx-auto grid max-w-6xl items-center gap-6 px-5 pt-10 lg:grid-cols-[1.05fr_1fr] lg:gap-0 lg:px-8 lg:pt-14">
            <div className="relative z-10 text-center lg:text-left">
              <p className="animate-rise font-medium text-teal">For creators in Nigeria and across Africa</p>
              <h1 className="mt-4 animate-rise font-headline text-[2.9rem] font-extrabold leading-[0.98] tracking-[-0.03em] [animation-delay:80ms] sm:text-7xl lg:text-[4.9rem]">
                Sell your<br /><RotatingWord words={["ebook", "templates", "recipes", "beats", "study notes", "patterns"]} /><br />from one link
              </h1>
              <p className="mx-auto mt-6 max-w-md animate-rise text-lg leading-relaxed text-white/75 [animation-delay:160ms] lg:mx-0">
                Open a store, set your price in naira and share it on WhatsApp. Buyers pay and download, and your share goes to your bank account.
              </p>
              <div className="mt-8 flex animate-rise flex-col items-center gap-3 [animation-delay:240ms] sm:flex-row sm:justify-center lg:justify-start">
                <Link href="/signup" className="inline-flex h-14 items-center gap-2 rounded-full bg-snow px-8 text-lg font-semibold text-coal transition-transform hover:-translate-y-0.5">Start selling free</Link>
                <a href="#try" className="inline-flex h-14 items-center gap-2 rounded-full px-6 text-lg font-semibold text-white hover:underline">Try a demo store <ArrowIcon className="rotate-90" /></a>
              </div>
            </div>
            <Tilt max={5} className="-mx-16 animate-rise [animation-delay:200ms] sm:-mx-6 lg:-ml-28 lg:-mr-44">
              <Image src={devices} alt="A Mindvill store and its earnings, shown on a laptop and a phone" priority sizes="(min-width: 1024px) 820px, 120vw" className="fade-edges w-full" />
            </Tilt>
          </div>
        </div>

        {/* Demo store: sits across the navy and the light, like a window opened over the page */}
        <section id="try" className="bg-[linear-gradient(180deg,var(--color-night)_0,var(--color-night)_24rem,var(--mv-frost)_24rem)] px-4 pb-24 pt-14 sm:px-5 lg:px-8 lg:pb-32">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-center font-headline text-4xl font-bold tracking-tight text-white sm:text-5xl">Be the buyer for a minute</h2>
            <p className="mx-auto mb-10 mt-3 max-w-lg text-center text-lg text-white/75">Pick something, pay for it and see what happens on both sides.</p>
            <DemoStore fees={fees} host={host} />
          </div>
        </section>

        {/* What you can sell */}
        <section id="sell" className="bg-frost px-5 pb-24 lg:px-8 lg:pb-32">
          <div className="mx-auto max-w-6xl">
            <Heading>If it’s a file, you can sell it</Heading>
            <ul className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {SELL.map(({ icon: I, title, body, tint }) => (
                <li key={title} className="reveal group">
                  <span className="relative inline-grid h-14 w-14 place-items-center">
                    <span aria-hidden="true" className="absolute inset-0 translate-x-2 translate-y-1.5 rounded-2xl transition-transform duration-300 dark:opacity-20 group-hover:translate-x-0 group-hover:translate-y-0" style={{ background: tint }} />
                    <I width={32} height={32} strokeWidth={1.5} className="relative text-night" />
                  </span>
                  <h3 className="mt-5 font-headline text-xl font-bold text-night">{title}</h3>
                  <p className="mt-2 leading-relaxed text-slate-ink">{body}</p>
                </li>
              ))}
            </ul>
            <p className="reveal mt-14 text-center text-slate-ink">
              <strong className="font-semibold text-night">On the way:</strong> online courses, memberships, event tickets and bookings.
            </p>
          </div>
        </section>

        {/* Steps */}
        <section id="how" className="bg-mist px-5 py-24 lg:px-8 lg:py-32">
          <div className="mx-auto max-w-6xl">
            <Heading>From idea to first sale in three steps</Heading>
            <div className="mt-14"><Steps host={host} /></div>
          </div>
        </section>

        {/* Ideas */}
        <section id="ideas" className="relative overflow-hidden bg-night px-5 py-24 text-white lg:px-8 lg:py-32">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-center font-headline text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">You know something<br />people will <span className="text-lit">pay to learn</span></h2>
            <p className="mx-auto mb-10 mt-5 max-w-md text-center text-lg text-white/75">Pick what you’re good at and see what you could make from it.</p>
            <Ideas />
            <p className="mt-8 text-center text-sm text-white/60">These are ideas with example prices, not products on sale.</p>
          </div>
        </section>

        {/* The book */}
        <section className="bg-frost px-5 py-20 lg:px-8 lg:py-28">
          <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
            <Tilt max={14} className="reveal mx-auto w-64 sm:w-80 lg:order-2 lg:w-[24rem]">
              <Image src={book} alt="A Mindvill ebook cover: The Digital Commerce Blueprint" sizes="(min-width: 1024px) 384px, 320px" className="w-full drop-shadow-[0_35px_35px_rgba(11,22,43,.4)]" />
            </Tilt>
            <div className="reveal text-center lg:text-left">
              <h2 className="font-headline text-4xl font-bold leading-[1.05] tracking-tight text-night sm:text-5xl">You’ve got a book in you. Put it on sale.</h2>
              <p className="mx-auto mt-5 max-w-lg text-lg leading-relaxed text-slate-ink lg:mx-0">
                You don’t need a publisher or a print run. Write what you already explain to people every week, save it as a PDF, give it a cover and set a price.
              </p>
              <Link href="/signup" className="mt-8 inline-flex h-13 items-center rounded-full bg-brand px-7 font-semibold text-white hover:bg-brand-dark">Open your store</Link>
            </div>
          </div>
        </section>

        {/* Fees */}
        <section id="fees" className="bg-white px-5 py-24 lg:px-8 lg:py-32">
          <div className="mx-auto max-w-5xl">
            <Heading>Free to open. We earn when you do.</Heading>
            <p className="reveal mx-auto mb-12 mt-4 max-w-xl text-center text-lg text-slate-ink">Our fee is {fee}. Move the sliders to see what you’d keep.</p>
            <Calculator fees={fees} />
            <p className="mt-10 text-center text-sm text-slate-ink">An estimate, not a promise of sales. You can also have your customer pay our fee instead of you.</p>
          </div>
        </section>

        {/* Where the money goes */}
        <section className="bg-night px-5 py-24 text-white lg:px-8 lg:py-32">
          <div className="mx-auto max-w-6xl text-center">
            <h2 className="font-headline text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">Your money goes to you,<br className="hidden sm:block" /> not through us</h2>
            <p className="mx-auto mt-5 max-w-xl text-lg text-white/75">Paystack takes the payment, splits it and sends your share to your bank account. {brand.name} never holds it.</p>
            <MoneyFlow />
          </div>
        </section>

        {/* Tools */}
        <section className="bg-mist px-5 py-24 lg:px-8 lg:py-32">
          <div className="mx-auto max-w-6xl">
            <Heading>The parts you’d rather not build yourself</Heading>
            <ul className="mt-14 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {TOOLS.map(({ icon: I, title, body, soon }) => (
                <li key={title} className="reveal relative z-0">
                  <div className="slab h-full p-6 transition-transform duration-300 hover:-translate-y-1.5">
                    <I width={26} height={26} className="text-brand" />
                    <h3 className="mt-4 font-headline text-lg font-bold text-night">{title}</h3>
                    {soon && <p className="mt-1 text-sm font-semibold text-[#b5401f] dark:text-coral">Coming with Pro</p>}
                    <p className="mt-2 text-[0.95rem] leading-relaxed text-slate-ink">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Questions */}
        <section id="questions" className="bg-frost px-5 py-24 lg:px-8 lg:py-32">
          <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_1.7fr] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 className="font-headline text-4xl font-bold tracking-tight text-night sm:text-5xl">Good questions</h2>
              <p className="mt-4 text-lg text-slate-ink">Something else? Write to <a href={`mailto:${brand.supportEmail}`} className="font-semibold text-brand hover:underline">{brand.supportEmail}</a>.</p>
            </div>
            <div className="divide-y divide-ice border-y border-ice">
              {FAQ.map(({ q, a }) => (
                <details key={q} name="faq" className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 font-headline text-xl font-bold text-night [&::-webkit-details-marker]:hidden">
                    {q}
                    <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mist text-xl leading-none text-harbour transition-transform duration-200 group-open:rotate-45">+</span>
                  </summary>
                  <p className="max-w-2xl pb-6 leading-relaxed text-slate-ink">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Last call */}
        <section className="relative isolate overflow-hidden bg-night px-5 py-32 text-center text-white lg:py-52">
          <Image src={dashboard} alt="" sizes="100vw" className="fade-edges absolute inset-0 -z-10 h-full w-full scale-125 object-cover opacity-70 sm:scale-105" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(closest-side,rgba(11,22,43,.86),rgba(11,22,43,.25))]" />
          <h2 className="font-headline text-5xl font-extrabold leading-none tracking-[-0.03em] sm:text-7xl">Open your store<br />today</h2>
          <p className="mx-auto mt-5 max-w-md text-lg text-white/80">It’s free, and it takes a few minutes on your phone.</p>
          <Link href="/signup" className="mt-9 inline-flex h-14 items-center rounded-full bg-snow px-9 text-lg font-semibold text-coal transition-transform hover:-translate-y-0.5">Start selling free</Link>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return <h2 className="reveal mx-auto max-w-3xl text-center font-headline text-4xl font-bold leading-[1.06] tracking-tight text-night sm:text-5xl">{children}</h2>;
}

/** Buyer → Paystack → the creator's bank, with the platform fee branching off */
function MoneyFlow() {
  const stops = [
    { title: "Your buyer", body: "Pays the price you set" },
    { title: "Paystack", body: "Takes the payment and splits it" },
    { title: "Your bank account", body: "Receives your share" },
  ];
  return (
    <ol className="mx-auto mt-14 flex max-w-4xl flex-col items-center md:flex-row">
      {stops.map((s, i) => (
        <li key={s.title} className="contents">
          {i > 0 && (
            <svg aria-hidden="true" viewBox="0 0 100 8" preserveAspectRatio="none" className="h-2 w-16 shrink rotate-90 my-7 md:my-0 md:w-full md:min-w-10 md:rotate-0">
              <path d="M0 4h100" stroke={i === 1 ? "#4fc3d9" : "#f57f62"} strokeWidth="3" strokeDasharray="8 6" vectorEffect="non-scaling-stroke" className="animate-[flow_1s_linear_infinite]" />
            </svg>
          )}
          <div className={`w-60 shrink-0 rounded-3xl border p-6 ${i === 2 ? "border-transparent bg-snow text-coal" : "border-white/15 bg-snow/[.06]"}`}>
            <p className="font-headline text-xl font-bold">{s.title}</p>
            <p className={`mt-1 ${i === 2 ? "text-coal/70" : "text-white/70"}`}>{s.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
