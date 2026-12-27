import Image from "next/image";
import Link from "next/link";
import devices from "@/assets/devices.webp";
import { CheckIcon } from "@/components/dashboard/icons";
import { ThemeToggle } from "@/components/theme";
import { LegalLinks } from "@/components/legal/legal-links";
import { Logo } from "@/components/marketing/logo";
import { brand } from "@/lib/brand";
import { headlineFont } from "@/lib/headline-font";

const POINTS = ["Free to open a store", "Prices in naira, paid to your Nigerian bank account", "Buyers download as soon as they pay"];

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className={`${headlineFont.variable} grid min-h-full flex-1 lg:grid-cols-2`}>
      <div className="flex flex-col bg-white px-5 py-7 sm:px-10">
        <Link href="/" className="self-start rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand">
          <Logo id="mv-auth" />
        </Link>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</main>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-neutral-500">
          <LegalLinks className="justify-center" />
          <ThemeToggle />
        </div>
      </div>
      <aside className="relative hidden overflow-hidden bg-night text-white lg:block">
        <div className="sticky top-0 flex h-screen max-h-[60rem] flex-col justify-center px-12 py-12 xl:px-16">
          <p className="max-w-md font-headline text-4xl font-bold leading-[1.08] tracking-tight xl:text-5xl">{brand.tagline}.</p>
          <ul className="mt-6 space-y-2.5 text-white/85">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-teal/20 text-teal"><CheckIcon width={14} height={14} strokeWidth={2.5} /></span>
                {p}
              </li>
            ))}
          </ul>
          <div className="-mx-24 mt-4">
            <Image src={devices} alt="" sizes="(min-width: 1024px) 60vw, 1px" className="fade-edges w-full" />
          </div>
        </div>
      </aside>
    </div>
  );
}
