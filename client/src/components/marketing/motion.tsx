"use client";

import { useRef, type ReactNode } from "react";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
