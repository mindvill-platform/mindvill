"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** "Sell your ebook / your templates / …": changes every couple of seconds */
export function RotatingWord({ words }: { words: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (calm()) return;
    const timer = setInterval(() => document.hidden || setI((n) => (n + 1) % words.length), 2200);
    return () => clearInterval(timer);
  }, [words.length]);
  return (
    <>
      <span className="sr-only">{words[0]}</span>
      <span aria-hidden="true" key={i} className="text-lit -mb-[0.14em] inline-block animate-[word-in_.45s_cubic-bezier(.2,.8,.2,1)] pb-[0.14em]">{words[i]}</span>
    </>
  );
}

/** Leans towards the pointer, like picking the thing up to look at it */
export function Tilt({ children, className = "", max = 9 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      className={`[perspective:1100px] ${className}`}
      onPointerMove={(e) => {
        const el = ref.current;
        if (!el || e.pointerType === "touch" || calm()) return;
        const r = e.currentTarget.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `rotateY(${x * max * 2}deg) rotateX(${-y * max * 2}deg)`;
      }}
      onPointerLeave={() => ref.current && (ref.current.style.transform = "")}
    >
      <div ref={ref} className="transition-transform duration-300 ease-out [transform-style:preserve-3d]">{children}</div>
    </div>
  );
}
