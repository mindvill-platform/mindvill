"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckIcon, WhatsAppIcon } from "@/components/dashboard/icons";
import { slugify } from "@/lib/slug";

const STEPS = [
  { title: "Open your store", body: "Choose a name and you have a store with its own link. There’s no website to build." },
  { title: "Add what you sell", body: "Upload a file, or describe a service you offer. Set your price in naira and publish." },
  { title: "Share it and get paid", body: "Post your link on WhatsApp, Instagram or anywhere else. Your share of each sale goes to your bank account." },
];
const MS = 6500;

/** The three steps play one after another until the visitor takes over */
export function Steps({ host }: { host: string }) {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"service" | "digital">("service");
  const box = useRef<HTMLDivElement>(null);
  const tookOver = useRef(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !box.current) return;
    const seen = new IntersectionObserver(([e]) => setAuto(e!.isIntersecting && !tookOver.current), { threshold: 0.4 });
    seen.observe(box.current);
    return () => seen.disconnect();
  }, []);
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => setStep((s) => (s + 1) % STEPS.length), MS);
    return () => clearTimeout(t);
  }, [auto, step]);

  const take = () => { tookOver.current = true; setAuto(false); };
  const slug = slugify(name) || "ada-studio";
  const link = `${host}/creator/${slug}`;

  return (
    <div ref={box} className="grid items-center gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
      <ol className="space-y-2">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <button
              type="button"
              aria-expanded={step === i}
              aria-controls="step-panel"
              onClick={() => { take(); setStep(i); }}
              className={`relative w-full overflow-hidden rounded-2xl p-5 text-left transition-colors ${step === i ? "bg-white ring-1 ring-ice" : "hover:bg-white/60"}`}
            >
              <span className="flex items-start gap-4">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-semibold ${step === i ? "bg-night text-white dark:bg-brand" : "bg-ice text-slate-ink"}`}>{i + 1}</span>
                <span>
                  <span className="block pt-0.5 font-headline text-2xl text-night">{s.title}</span>
                  <span className={`grid transition-[grid-template-rows] duration-300 ${step === i ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                    <span className="overflow-hidden text-slate-ink"><span className="block pt-1.5">{s.body}</span></span>
                  </span>
                </span>
              </span>
              {step === i && auto && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-brand" style={{ animation: `fill-x ${MS}ms linear` }} />}
            </button>
          </li>
        ))}
      </ol>

      <div id="step-panel">
        <div className="min-h-[25rem] overflow-hidden rounded-3xl bg-white p-6 ring-1 ring-ice sm:p-9">
          <div key={step} className="animate-[pop_.45s_ease-out]">
            {step === 0 && (
              <>
                <label htmlFor="try-name" className="font-headline text-3xl leading-tight text-night">What would you call your store?</label>
                <input
                  id="try-name"
                  value={name}
                  onFocus={take}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  placeholder="Ada Studio"
                  autoComplete="off"
                  className="mt-5 block h-14 w-full rounded-xl border border-tide bg-frost px-4 text-lg text-night placeholder:text-slate-ink/60 focus:outline-2 focus:outline-brand"
                />
                <p className="mt-4 text-sm text-slate-ink">Your link would be</p>
                <p className="mt-1 text-lg font-semibold leading-snug text-night [overflow-wrap:anywhere]" aria-live="polite">{host}/creator/<span className="text-brand">{slug}</span></p>
                <Link href="/signup" className="mt-7 inline-flex h-12 items-center rounded-full bg-brand px-6 font-semibold text-white hover:bg-brand-dark">Get this link</Link>
              </>
            )}
            {step === 1 && (
              <>
                <p className="font-headline text-3xl leading-tight text-night">What are you selling?</p>
                <div role="group" aria-label="What are you selling?" className="mt-5 grid grid-cols-2 gap-3">
                  {([["service", "A service", "Work you do for someone"], ["digital", "A digital product", "Files people download"]] as const).map(([id, title, body]) => (
                    <button key={id} type="button" aria-pressed={kind === id} onClick={() => { take(); setKind(id); }} className={`rounded-xl border p-4 text-left transition-colors ${kind === id ? "border-brand bg-brand/5" : "border-ice hover:bg-frost"}`}>
                      <span className="block font-semibold text-night">{title}</span>
                      <span className="mt-0.5 block text-sm text-slate-ink">{body}</span>
                    </button>
                  ))}
                </div>
                <dl key={kind} className="mt-5 animate-[pop_.35s_ease-out] divide-y divide-ice border-y border-ice">
                  {(kind === "service"
                    ? [["Name", "Logo and brand kit"], ["Price", "₦85,000"], ["After they pay", "“I’ll message you on WhatsApp today.”"]]
                    : [["Name", "Social media template pack"], ["Price", "₦6,500"], ["After they pay", "social-media-templates.zip"]]
                  ).map(([label, value]) => (
                    <div key={label} className="flex items-baseline justify-between gap-6 py-3"><dt className="shrink-0 text-slate-ink">{label}</dt><dd className="min-w-0 text-right font-medium text-night [overflow-wrap:anywhere]">{value}</dd></div>
                  ))}
                </dl>
                <p className="mt-5 inline-flex animate-[pop_.4s_.9s_ease-out_both] items-center gap-2 rounded-full bg-leaf/10 px-4 py-2 text-sm font-semibold text-leaf"><CheckIcon width={16} height={16} /> Published</p>
              </>
            )}
            {step === 2 && (
              <div className="-m-6 min-h-[25rem] bg-[#ece7df] p-5 sm:-m-9 sm:p-8">
                <p className="flex items-center gap-2 text-sm font-semibold text-[#4b5b4f]"><WhatsAppIcon width={18} height={18} /> Lekki Business Circle</p>
                <div className="ml-auto mt-5 max-w-[88%] animate-[pop_.4s_.2s_ease-out_both] rounded-2xl rounded-tr-sm bg-[#d9fdd3] p-3.5 text-[#14281b] shadow-sm">
                  Good morning all. I’m taking new brand design work this month. Prices and booking here: <span className="font-medium text-[#0a63a8] [overflow-wrap:anywhere]">{link}</span>
                </div>
                <div className="mt-3 max-w-[80%] animate-[pop_.4s_1.1s_ease-out_both] rounded-2xl rounded-tl-sm bg-snow p-3.5 text-[#14281b] shadow-sm">
                  <span className="block text-sm font-semibold text-[#b4502f]">Mama Tobi</span>
                  Just paid for the logo. This is so easy!
                </div>
                <div className="mt-6 animate-[pop_.5s_2s_ease-out_both] rounded-2xl bg-night p-4 text-white shadow-xl">
                  <span className="block text-sm text-white/70">New sale</span>
                  <span className="font-headline text-2xl leading-tight">Logo and brand kit, ₦85,000</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
