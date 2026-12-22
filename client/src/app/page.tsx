import Link from "next/link";
import { brand } from "@/lib/brand";
import { LegalLinks } from "@/components/legal/legal-links";

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand">{brand.name}</p>
      <h1 className="mt-4 max-w-2xl text-4xl font-bold tracking-tight text-neutral-900 sm:text-5xl">
        {brand.tagline}.
      </h1>
      <p className="mt-4 max-w-xl text-base text-neutral-600">
        Sell ebooks, templates, guides, music and more to buyers across Africa. Payments go straight to your bank
        account{brand.payoutPromise ? ` (${brand.payoutPromise.toLowerCase()})` : ""}, and real people answer support.
      </p>
      <div className="mt-8 flex w-full max-w-xs flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
        <Link
          href="/signup"
          className="inline-flex h-11 items-center justify-center rounded-lg bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-dark"
        >
          Start selling
        </Link>
        <Link
          href="/login"
          className="inline-flex h-11 items-center justify-center rounded-lg border border-neutral-300 px-6 text-sm font-semibold text-neutral-900 hover:bg-neutral-50"
        >
          Log in
        </Link>
      </div>
      <LegalLinks className="mt-16 justify-center text-sm text-neutral-500" />
    </main>
  );
}
