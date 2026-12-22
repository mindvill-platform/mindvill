import Link from "next/link";
import { brand } from "@/lib/brand";
import { LegalLinks } from "@/components/legal/legal-links";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-full flex-1 flex-col items-center bg-neutral-50 px-4 py-10 sm:justify-center">
      <Link href="/" className="mb-8 text-2xl font-bold tracking-tight text-brand">
        {brand.name}
      </Link>
      <main className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
        {children}
      </main>
      <p className="mt-8 text-center text-xs text-neutral-500">{brand.tagline}.</p>
      <LegalLinks className="mt-3 justify-center text-xs text-neutral-500" />
    </div>
  );
}
