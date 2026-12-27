"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckIcon, UploadIcon, WhatsAppIcon } from "@/components/dashboard/icons";
import { slugify } from "@/lib/slug";

const STEPS = [
  { title: "Claim your store link", body: "Pick a name and you have a store. No website or developer needed." },
  { title: "Upload what you made", body: "Add your file, a cover and a price in naira. Publish when you’re happy." },
  { title: "Share it and get paid", body: "Send the link to your WhatsApp groups and put it in your bio. Your share of each sale goes to your bank account." },
];
const MS = 6500;

/** The three steps play one after another until the visitor takes over */
export function Steps({ host }: { host: string }) {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(false);
  const [name, setName] = useState("");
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
              className={`relative w-full overflow-hidden rounded-2xl p-5 text-left transition-colors ${step === i ? "bg-white shadow-[0_12px_40px_-18px_rgba(11,22,43,.35)]" : "hover:bg-white/60"}`}
            >
              <span className="flex items-start gap-4">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-headline font-bold ${step === i ? "bg-night text-white dark:bg-brand" : "bg-ice text-harbour"}`}>{i + 1}</span>
                <span>
                  <span className="block pt-1 font-headline text-xl font-bold text-night">{s.title}</span>
                  <span className={`grid transition-[grid-template-rows] duration-300 ${step === i ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                    <span className="overflow-hidden text-slate-ink"><span className="block pt-1.5">{s.body}</span></span>
                  </span>
                </span>
              </span>
              {step === i && auto && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 origin-left bg-gradient-to-r from-teal via-brand to-coral" style={{ animation: `fill-x ${MS}ms linear` }} />}
            </button>
          </li>
        ))}
      </ol>

      <div id="step-panel" className="relative z-0">
        <div className="slab min-h-[23rem] p-6 sm:p-9">
          <div key={step} className="animate-[pop_.45s_ease-out]">
            {step === 0 && (
              <>
                <label htmlFor="try-name" className="font-headline text-2xl font-bold text-night">What would you call your store?</label>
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
                <p className="mt-1 font-headline text-xl font-bold leading-snug text-night [overflow-wrap:anywhere]" aria-live="polite">{host}/creator/<span className="text-inked">{slug}</span></p>
                <Link href="/signup" className="mt-7 inline-flex h-12 items-center rounded-full bg-brand px-6 font-semibold text-white hover:bg-brand-dark">Claim a link</Link>
              </>
            )}
            {step === 1 && (
              <>
                <p className="font-headline text-2xl font-bold text-night">New product</p>
                <div className="mt-5 flex items-center gap-4 rounded-xl border-2 border-dashed border-tide bg-frost p-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-mist text-harbour"><UploadIcon /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-night">jamb-maths-practice.pdf</span>
                    <span className="mt-2 block h-2 overflow-hidden rounded-full bg-ice"><span className="block h-full origin-left rounded-full bg-gradient-to-r from-teal to-brand" style={{ animation: "fill-x 1.8s ease-out" }} /></span>
                  </span>
                </div>
                <dl className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-frost p-4"><dt className="text-sm text-slate-ink">Price</dt><dd className="font-headline text-2xl font-bold text-night">₦2,500</dd></div>
                  <div className="rounded-xl bg-frost p-4"><dt className="text-sm text-slate-ink">Who sees it</dt><dd className="font-headline text-2xl font-bold text-night">Everyone</dd></div>
                </dl>
                <p className="mt-5 inline-flex animate-[pop_.4s_1.7s_ease-out_both] items-center gap-2 rounded-full bg-[#dff5ec] px-4 py-2 text-sm font-semibold text-[#0d6a4b]"><CheckIcon width={16} height={16} /> Published</p>
              </>
            )}
            {step === 2 && (
              <div className="-m-6 min-h-[23rem] rounded-[1.4rem] bg-[#e9e1d6] p-5 sm:-m-9 sm:p-8">
                <p className="flex items-center gap-2 text-sm font-semibold text-[#4b5b4f]"><WhatsAppIcon width={18} height={18} /> Lekki Mums Exchange</p>
                <div className="ml-auto mt-5 max-w-[88%] animate-[pop_.4s_.2s_ease-out_both] rounded-2xl rounded-tr-sm bg-[#d9fdd3] p-3.5 text-[#14281b] shadow-sm">
                  Hello everyone! My practice pack is out. Get it here: <span className="font-medium text-[#0a63a8] [overflow-wrap:anywhere]">{link}</span>
                </div>
                <div className="mt-3 max-w-[80%] animate-[pop_.4s_1.1s_ease-out_both] rounded-2xl rounded-tl-sm bg-snow p-3.5 text-[#14281b] shadow-sm">
                  <span className="block text-sm font-semibold text-[#b4502f]">Mama Tobi</span>
                  How much is it, and how do I get it?
                </div>
                <div className="mt-6 animate-[pop_.5s_2s_ease-out_both] rounded-2xl bg-night p-4 text-white shadow-xl">
                  <span className="block text-sm text-teal">New sale</span>
                  <span className="font-headline text-xl font-bold">JAMB Maths practice pack, ₦2,500</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
