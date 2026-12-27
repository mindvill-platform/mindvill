import type { Metadata } from "next";
import Link from "next/link";
import { LogoMark } from "@/components/marketing/logo";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="grid flex-1 place-items-center px-6 py-24 text-center">
      <div>
        <LogoMark id="mv-lost" className="drawing mx-auto h-16 w-auto" />
        <h1 className="mt-8 text-3xl font-semibold tracking-tight">Page not found</h1>
        <p className="mx-auto mt-3 max-w-sm text-dust">The link may be old, or a letter may be missing. Check it, or start again from the home page.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/" className="inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-dark">Go to the home page</Link>
          <Link href="/dashboard" className="inline-flex h-11 items-center rounded-full border border-sand px-6 text-sm font-semibold hover:bg-sand/50">My dashboard</Link>
        </div>
      </div>
    </main>
  );
}
