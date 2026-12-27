import Link from "next/link";
import { SampleCover, SAMPLES } from "@/components/marketing/samples";
import { CheckIcon } from "@/components/dashboard/icons";
import { ThemeToggle } from "@/components/theme";
import { LegalLinks } from "@/components/legal/legal-links";
import { Logo } from "@/components/marketing/logo";
import { brand } from "@/lib/brand";

const POINTS = ["Sell digital products and services from one store", "Set prices in naira and get paid to your bank account", "Free to open. A small fee only when you sell"];

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-full flex-1 lg:grid-cols-2">
      <div className="flex flex-col bg-white px-5 py-7 sm:px-10">
        <Link href="/" className="self-start rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand">
          <Logo />
        </Link>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</main>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-neutral-500">
          <LegalLinks className="justify-center" />
          <ThemeToggle />
        </div>
      </div>
      <aside className="relative hidden overflow-hidden bg-night text-white lg:block">
        <div className="sticky top-0 flex h-screen max-h-[60rem] flex-col justify-center px-12 py-12 xl:px-16">
          <p className="max-w-md text-balance font-headline text-6xl leading-[0.98] xl:text-7xl">{brand.tagline}.</p>
          <ul className="mt-8 space-y-3 text-lg text-white/85">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-white"><CheckIcon width={14} height={14} strokeWidth={2.5} /></span>
                {p}
              </li>
            ))}
          </ul>
          <div aria-hidden="true" className="mt-12 grid max-w-lg grid-cols-3 gap-3">
            {SAMPLES.map((item) => <SampleCover key={item.id} id={item.id} className="aspect-4/3 rounded-xl ring-1 ring-white/10" />)}
          </div>
        </div>
      </aside>
    </div>
  );
}
