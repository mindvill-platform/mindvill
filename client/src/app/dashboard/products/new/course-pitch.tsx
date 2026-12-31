import Link from "next/link";
import { PlayIcon } from "@/components/dashboard/icons";

const POINTS = [
  "Write lessons with text, video links and quizzes, grouped in chapters.",
  "Sell the course at one price. Students keep it for good and pick up where they stopped.",
  "Let people try a lesson before they pay.",
];

/** What someone without Pro sees when they pick "Online course" */
export function CoursePitch({ open, ended }: { open: boolean; ended: boolean }) {
  return (
    <div className="mx-auto max-w-lg">
      <Link href="/dashboard/products/new" className="text-sm text-neutral-500 hover:text-neutral-800">← Choose something else</Link>
      <section className="mt-3 rounded-2xl border border-cream/10 bg-forest p-6 text-cream sm:p-8">
        <PlayIcon width={28} height={28} className="text-accent-light" />
        <h1 className="font-display mt-4 text-[2rem] font-medium leading-tight">{ended ? "Go Pro again to add a course" : "Online courses are part of Pro"}</h1>
        <ul className="mt-5 list-disc space-y-2 pl-5 text-cream/85">{POINTS.map((p) => <li key={p}>{p}</li>)}</ul>
        {open ? (
          <Link href="/dashboard/pro" className="mt-6 inline-flex h-11 items-center rounded-full bg-accent px-5 font-semibold text-white hover:bg-accent-dark">See Pro</Link>
        ) : (
          <p className="mt-6 text-sm text-cream/75">Pro isn&apos;t on sale yet. You can sell digital products and services without it.</p>
        )}
      </section>
    </div>
  );
}
