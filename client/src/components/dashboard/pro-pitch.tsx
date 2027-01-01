import Link from "next/link";
import type { ReactNode } from "react";
import { brand } from "@/lib/brand";

/** What someone without Pro sees in place of a Pro tool */
export function ProPitch({ icon, title, points, open }: { icon: ReactNode; title: string; points: string[]; open: boolean }) {
  return (
    <section className="mx-auto max-w-lg rounded-2xl border border-cream/10 bg-forest p-6 text-cream sm:p-8">
      <span className="text-accent-light [&_svg]:h-7 [&_svg]:w-7">{icon}</span>
      <h1 className="font-display mt-4 text-[2rem] font-medium leading-tight">{title}</h1>
      <ul className="mt-5 list-disc space-y-2 pl-5 text-cream/85">{points.map((p) => <li key={p}>{p}</li>)}</ul>
      {open ? (
        <Link href="/dashboard/pro" className="mt-6 inline-flex h-11 items-center rounded-full bg-accent px-5 font-semibold text-white hover:bg-accent-dark">See Pro</Link>
      ) : (
        <p className="mt-6 text-sm text-cream/75">{brand.name} Pro isn&apos;t on sale yet. You can sell digital products and services without it.</p>
      )}
    </section>
  );
}
