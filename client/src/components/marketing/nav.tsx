"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "./logo";

const LINKS = [
  { href: "#try", label: "Try the demo" },
  { href: "#how", label: "How it works" },
  { href: "#sell", label: "What you can sell" },
  { href: "#fees", label: "Fees" },
  { href: "#questions", label: "Questions" },
];

export function MarketingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={`sticky top-0 z-50 text-white transition-colors duration-300 ${scrolled || open ? "bg-night/95 shadow-[0_1px_0_rgba(255,255,255,.09)] backdrop-blur" : "bg-night"}`}>
      <div className="mx-auto flex h-[4.5rem] max-w-6xl items-center justify-between gap-3 px-5 sm:gap-6 lg:px-8">
        <Link href="/" className="rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal">
          <Logo onDark id="mv-nav" />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-7 text-[0.94rem] text-white/80 lg:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="transition-colors hover:text-white">{l.label}</a>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-4">
          <Link href="/login" className="hidden text-[0.94rem] font-medium text-white/90 hover:text-white sm:block">Log in</Link>
          <Link href="/signup" className="inline-flex h-10 items-center whitespace-nowrap rounded-full bg-white px-4 text-sm max-[359px]:hidden sm:px-5 font-semibold text-night transition-transform hover:-translate-y-0.5">Start selling</Link>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="grid h-10 w-10 place-items-center rounded-full border border-white/20 lg:hidden"
          >
            <span aria-hidden="true" className="relative block h-3 w-4.5">
              <span className={`absolute inset-x-0 top-0 h-0.5 rounded bg-white transition-transform ${open ? "translate-y-[5px] rotate-45" : ""}`} />
              <span className={`absolute inset-x-0 bottom-0 h-0.5 rounded bg-white transition-transform ${open ? "-translate-y-[5px] -rotate-45" : ""}`} />
            </span>
          </button>
        </div>
      </div>
      <nav id="mobile-menu" aria-label="Menu" hidden={!open} className="absolute inset-x-0 top-full border-t border-white/10 bg-night px-5 pb-6 pt-2 shadow-2xl lg:hidden">
        {[...LINKS, { href: "/login", label: "Log in" }].map((l) => (
          <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block border-b border-white/10 py-3.5 text-lg font-medium last:border-0">{l.label}</a>
        ))}
      </nav>
    </header>
  );
}
