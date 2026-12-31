import type { ComponentType, ReactNode, SVGProps } from "react";
import Link from "next/link";
import { ArrowIcon, BookIcon, ChartIcon, ChatIcon, CheckIcon, LayersIcon, LockIcon, PlayIcon, SentIcon, ShareIcon, SparkIcon } from "@/components/dashboard/icons";
import { Calculator } from "@/components/marketing/calculator";
import { DemoStore } from "@/components/marketing/demo-store";
import { MarketingFooter } from "@/components/marketing/footer";
import { HeroStore } from "@/components/marketing/hero-store";
import { Ideas } from "@/components/marketing/ideas";
import { MarketingNav } from "@/components/marketing/nav";
import { Steps } from "@/components/marketing/steps";
import { brand } from "@/lib/brand";
import { describeFee } from "@/lib/fee-text";
import { feeBreakdown } from "@/lib/fees";
import { formatNaira } from "@/lib/money";
import { getPublicCourses } from "@/lib/academy";
import { getPublicFees, type PublicFees } from "@/lib/public-fees";
import { siteUrl } from "@/lib/site";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

const WAYS = [
  {
    title: "Digital products", lead: "Make it once and sell it as many times as you like.",
    list: ["Templates and design files", "Music, beats and sound packs", "Software, plugins and spreadsheets", "Photos, presets and video files", "Guides, notes and practice papers"],
    after: "The buyer pays and gets the files at once, even while you sleep.",
  },
  {
    title: "Services", lead: "Put a clear price on your time and your skill.",
    list: ["Design, branding and photography", "Websites, apps and tech support", "Consulting and one-to-one calls", "Lessons, tutoring and coaching", "Writing, editing and translation"],
    after: "The client pays first, then sees your message on what happens next.",
  },
];

const TOOLS: { icon: Icon; title: string; body: string; soon?: boolean }[] = [
  { icon: ShareIcon, title: "Easy to share", body: "Send your link to WhatsApp or X in one tap, or print a QR poster for your shop or stand." },
  { icon: SentIcon, title: "Clear next steps", body: "Write one message for each service. Every client sees it as soon as they’ve paid." },
  { icon: LockIcon, title: "Private downloads", body: "Each buyer has their own link with a daily limit, so your files don’t travel far." },
  { icon: ChartIcon, title: "Earnings you can follow", body: "See what you made on every sale after fees, and download a statement when you need one." },
  { icon: BookIcon, title: "One place for buyers", body: "Your customers log in with their email and find everything they’ve paid for." },
  { icon: LayersIcon, title: "Bring your products", body: "Already selling on Selar? Upload your products file and we’ll add them as drafts." },
  { icon: ChatIcon, title: "Support from people", body: "Open a ticket in your dashboard and follow it until it’s sorted. A person replies." },
  { icon: SparkIcon, title: brand.ai, body: "Talk through an idea and get a first draft of a digital product, ready to edit.", soon: true },
];

export default async function HomePage() {
  const [fees, courses] = await Promise.all([getPublicFees(), getPublicCourses()]);
  const academy = Boolean(courses?.length);
  const host = new URL(siteUrl()).host.replace(/^www\./, "");
  const fee = describeFee({ config: fees.config });

  const FAQ: { q: string; a: ReactNode }[] = [
    { q: "What can I sell?", a: "Two things: digital products, which are files people download, and services, which are work you do for someone. You can sell both from the same store. Online courses, with lessons, video and quizzes, come with our Pro plan. Memberships, event tickets and a booking calendar aren’t ready yet." },
    { q: "How do services work?", a: "You describe the service, set a price and write a short message about what happens after someone pays, such as how to reach you and when you’ll start. Your client pays first and sees that message straight away. You then do the work and hand it over the way you agreed." },
    { q: "What does it cost to start?", a: "Nothing. Opening a store and adding what you sell is free. We only charge when you make a sale. Pro, a paid plan with extra tools, is coming later and will be optional." },
    { q: "What are the fees?", a: <>Our platform fee is {fee}. Paystack, who handles the payment, also charges a processing fee, usually {describeFee({ config: fees.processing })}. Both come out of the sale, and you can choose to have your customer pay our fee instead.</> },
    { q: "How do I get my money?", a: <>You add your Nigerian bank account, and Paystack sends your share of each sale to it. {brand.name} never holds your money, so there’s nothing to withdraw. How long it takes depends on Paystack and your bank.</> },
    { q: "Can people outside Nigeria buy from me?", a: "Yes. They can open your store from anywhere, and how they can pay depends on what Paystack accepts for their card or bank. Prices are in naira, and payouts go to Nigerian bank accounts for now." },
    { q: "Do I need a website?", a: "No. Your store has its own link, and you can set everything up from your phone." },
    { q: "Can I move from another platform?", a: "Yes. If you have your products in a CSV file, such as the one Selar gives you, upload it and we’ll add them as drafts. You then upload the files and publish." },
    { q: "Is there anything I can’t sell?", a: <>Yes: leaked exam papers, other people’s work, anything that promises guaranteed income, and a few more. The full list is in our <Link href="/legal/prohibited" className="font-semibold text-brand hover:underline">prohibited products policy</Link>.</> },
  ];

  return (
    <div className="bg-white">
      <MarketingNav academy={academy} />
      <main className="overflow-x-clip [&_h1]:text-balance [&_h2]:text-balance [&_p]:text-pretty [&_section]:scroll-mt-16">
        {/* Hero */}
        <div className="bg-frost">
          <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-16 px-5 pb-16 pt-14 sm:pt-20 lg:min-h-[44rem] lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:gap-14 lg:px-8 lg:pb-24 lg:pt-16">
            <div>
              <h1 className="animate-rise font-headline text-[3.6rem] leading-[0.95] text-night sm:text-[5.5rem] lg:text-[6.1rem]">Get paid for what you do.</h1>
              <p className="mt-7 max-w-lg animate-rise text-lg leading-relaxed text-slate-ink [animation-delay:80ms] sm:text-xl sm:leading-relaxed">
                Sell your digital products and services from one simple store. Set your price in naira, share your link, and your share of every sale goes to your bank account.
              </p>
              <div className="mt-9 flex animate-rise flex-wrap items-center gap-x-7 gap-y-4 [animation-delay:160ms]">
                <Link href="/signup" className="inline-flex h-14 items-center rounded-full bg-brand px-8 text-lg font-semibold text-white transition-colors hover:bg-brand-dark">Open your store</Link>
                <a href="#try" className="inline-flex h-14 items-center gap-2 text-lg font-semibold text-night hover:text-brand">Try the demo <ArrowIcon className="rotate-90" /></a>
              </div>
              <p className="mt-6 animate-rise text-slate-ink [animation-delay:240ms]">Free to open. You pay a small fee only when you sell.</p>
            </div>
            <div className="animate-rise [animation-delay:200ms]"><HeroStore fees={fees} host={host} /></div>
          </div>
        </div>

        {/* What you can sell */}
        <section id="sell" className="px-5 py-24 lg:px-8 lg:py-32">
          <div className="mx-auto max-w-6xl">
            <Heading>Two ways to earn, one place to sell</Heading>
            <div className="mt-14 grid gap-x-20 gap-y-16 md:grid-cols-2">
              {WAYS.map((w) => (
                <div key={w.title} className="reveal">
                  <h3 className="font-headline text-4xl leading-none text-night">{w.title}</h3>
                  <p className="mt-3 text-lg text-slate-ink">{w.lead}</p>
                  <ul className="mt-7 divide-y divide-ice border-y border-ice text-lg text-night">
                    {w.list.map((item) => <li key={item} className="py-3.5">{item}</li>)}
                  </ul>
                  <p className="mt-6 flex gap-3 leading-relaxed text-slate-ink"><CheckIcon width={20} height={20} strokeWidth={2.5} className="mt-0.5 shrink-0 text-brand" /> {w.after}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Demo store */}
        <section id="try" className="bg-mist px-4 py-24 sm:px-5 lg:px-8 lg:pb-36 lg:pt-32">
          <div className="mx-auto max-w-6xl">
            <Heading sub="Pick something, pay for it, and watch what happens on both sides. No money moves.">Buy something from Ada</Heading>
            <div className="mt-12"><DemoStore fees={fees} host={host} /></div>
          </div>
        </section>

        {/* Steps */}
        <section id="how" className="bg-frost px-5 py-24 lg:px-8 lg:py-32">
          <div className="mx-auto max-w-6xl">
            <Heading>Three steps to your first sale</Heading>
            <div className="mt-14"><Steps host={host} /></div>
          </div>
        </section>

        {/* Ideas */}
        <section id="ideas" className="px-5 py-24 lg:px-8 lg:py-32">
          <div className="mx-auto max-w-6xl">
            <Heading sub="Choose what you do and see what you could put a price on. These are ideas, not products on sale.">You already have something to sell</Heading>
            <div className="mt-14"><Ideas /></div>
          </div>
        </section>

        {/* Where the money goes */}
        <section className="bg-night px-5 py-24 text-white lg:px-8 lg:py-32">
          <div className="mx-auto max-w-6xl">
            <h2 className="max-w-3xl font-headline text-5xl leading-[1] sm:text-7xl">Your money goes straight to you</h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/75">Paystack takes the payment, splits it and sends your share to your bank account. {brand.name} never holds your money.</p>
            <MoneyFlow fees={fees} />
          </div>
        </section>

        {/* Fees */}
        <section id="fees" className="bg-mist px-5 py-24 lg:px-8 lg:py-32">
          <div className="mx-auto max-w-6xl">
            <Heading sub={<>Our fee is {fee}. Move the sliders to see what you’d keep.</>}>We only earn when you do</Heading>
            <div className="mt-12"><Calculator fees={fees} /></div>
            <p className="mt-6 text-slate-ink">This is an estimate, not a promise of sales. You can also have your customer pay our fee instead of you.</p>
          </div>
        </section>

        {/* Tools */}
        <section className="px-5 py-24 lg:px-8 lg:py-32">
          <div className="mx-auto max-w-6xl">
            <Heading>The business side, sorted</Heading>
            <ul className="mt-14 grid gap-x-14 sm:grid-cols-2 lg:grid-cols-3">
              {TOOLS.map(({ icon: I, title, body, soon }) => (
                <li key={title} className="reveal border-t border-ice py-8">
                  <I width={26} height={26} strokeWidth={1.6} className="text-brand" />
                  <h3 className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-semibold text-night">{title}{soon && <span className="rounded-full bg-mist px-2.5 py-0.5 text-sm font-medium text-slate-ink">Coming with Pro</span>}</h3>
                  <p className="mt-1.5 leading-relaxed text-slate-ink">{body}</p>
                </li>
              ))}
              <li className="reveal border-t border-ice py-8">
                <PlayIcon width={26} height={26} strokeWidth={1.6} className="text-brand" />
                <h3 className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-semibold text-night">{brand.name} Academy<span className="rounded-full bg-mist px-2.5 py-0.5 text-sm font-medium text-slate-ink">{academy ? "Free" : "Coming soon, free"}</span></h3>
                <p className="mt-1.5 leading-relaxed text-slate-ink">Short lessons on skills people pay for, and on how to sell them.</p>
                {academy && <Link href="/academy" className="mt-3 inline-block font-semibold text-brand hover:underline">See the courses</Link>}
              </li>
            </ul>
          </div>
        </section>

        {/* Questions */}
        <section id="questions" className="bg-frost px-5 py-24 lg:px-8 lg:py-32">
          <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_1.7fr] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 className="font-headline text-5xl leading-[1] text-night sm:text-6xl">Good questions</h2>
              <p className="mt-5 text-lg text-slate-ink">Something else? Write to <a href={`mailto:${brand.supportEmail}`} className="font-semibold text-brand hover:underline">{brand.supportEmail}</a>.</p>
            </div>
            <div className="divide-y divide-ice border-y border-ice">
              {FAQ.map(({ q, a }) => (
                <details key={q} name="faq" className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-semibold text-night [&::-webkit-details-marker]:hidden">
                    {q}
                    <span aria-hidden="true" className="text-2xl font-light leading-none text-slate-ink transition-transform duration-200 group-open:rotate-45">+</span>
                  </summary>
                  <p className="max-w-2xl pb-6 leading-relaxed text-slate-ink">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Last call */}
        <section className="relative isolate overflow-hidden bg-brand px-5 py-28 text-white lg:px-8 lg:py-40">
          <div aria-hidden="true" className="absolute -right-32 top-1/2 -z-10 h-[34rem] w-[34rem] -translate-y-1/2 rounded-full bg-night max-lg:opacity-0" />
          <div className="mx-auto max-w-6xl">
            <h2 className="max-w-3xl font-headline text-6xl leading-[0.95] sm:text-8xl">Your work is worth paying for.</h2>
            <p className="mt-6 max-w-md text-lg text-white/90">Open your store today. It’s free, and it takes a few minutes on your phone.</p>
            <Link href="/signup" className="mt-9 inline-flex h-14 items-center rounded-full bg-snow px-9 text-lg font-semibold text-coal transition-colors hover:bg-cream">Open your store</Link>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}

function Heading({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="reveal">
      <h2 className="max-w-3xl font-headline text-5xl leading-[1] text-night sm:text-6xl">{children}</h2>
      {sub && <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-ink">{sub}</p>}
    </div>
  );
}

/** One real sum, from the buyer to the seller's bank account */
function MoneyFlow({ fees }: { fees: PublicFees }) {
  const price = 8_500_000;
  const sale = feeBreakdown(price, fees.config, "creator", false, fees.processing);
  const stops = [
    { title: "Your client pays", amount: price, body: "For a logo and brand kit" },
    { title: "Paystack takes out the fees", amount: sale.platformFee + sale.processingFee, body: `${formatNaira(sale.platformFee)} for ${brand.name}, about ${formatNaira(sale.processingFee)} for processing` },
    { title: "Your bank account gets", amount: sale.creatorNet, body: "Sent to you by Paystack" },
  ];
  return (
    <ol className="mt-16 grid gap-y-10 md:grid-cols-3">
      {stops.map((s, i) => (
        <li key={s.title} className="relative border-l border-white/20 pl-6 md:border-l-0 md:border-t md:pl-0 md:pr-8 md:pt-8">
          <span aria-hidden="true" className={`absolute -left-[5px] top-1 h-2.5 w-2.5 rounded-full md:-top-[5px] md:left-0 ${i === 2 ? "bg-[#6f8dff]" : i === 1 ? "bg-[#d9ab5b]" : "bg-snow"}`} />
          <p className="text-white/75">{s.title}</p>
          <p className="mt-3 font-headline text-5xl leading-none lg:text-6xl">{formatNaira(s.amount)}</p>
          <p className="mt-3 text-white/60">{s.body}</p>
        </li>
      ))}
    </ol>
  );
}
