import Link from "next/link";
import { LogoMark } from "@/components/marketing/logo";
import { brand } from "@/lib/brand";
import { ThemeToggle } from "@/components/theme";
import { LegalLinks } from "@/components/legal/legal-links";

export default function LegalLayout({ children }: LayoutProps<"/legal">) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-cream text-ink">
      <header className="border-b border-sand bg-paper/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="inline-flex items-center gap-2 text-xl font-bold leading-none tracking-tight">
            <LogoMark id="mv-legal" className="h-6 w-auto" /> {brand.name}
          </Link>
          <Link href="/legal" className="text-sm font-semibold text-dust hover:text-ink">
            Legal
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-8 sm:px-6 lg:px-8 lg:pt-12">{children}</main>
      <footer className="border-t border-sand">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-dust sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            Questions?{" "}
            <a href={`mailto:${brand.supportEmail}`} className="font-semibold text-accent hover:underline">
              {brand.supportEmail}
            </a>
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <LegalLinks />
            <ThemeToggle className="text-xs" />
          </div>
        </div>
      </footer>
    </div>
  );
}
