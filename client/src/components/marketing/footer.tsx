import Link from "next/link";
import { LEGAL_DOCS, LEGAL_ORDER } from "@/content/legal";
import { brand } from "@/lib/brand";
import { legalPath } from "@/lib/legal";
import { ThemeToggle } from "@/components/theme";
import { Logo } from "./logo";

const COLUMNS = [
  { title: "Product", links: [["/#sell", "What you can sell"], ["/#try", "Demo"], ["/#how", "How it works"], ["/#fees", "Fees"]] },
  { title: "Your account", links: [["/signup", "Start selling"], ["/login", "Log in"], ["/library", "My purchases"]] },
  { title: "Legal", links: LEGAL_ORDER.map((key) => [legalPath(key), LEGAL_DOCS[key].short]) },
] as const;

export function MarketingFooter() {
  return (
    <footer className="border-t border-ice bg-white px-5 pb-12 pt-16 lg:px-8">
      <div className="mx-auto grid max-w-6xl gap-10 sm:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="sm:col-span-3 lg:col-span-1">
          <Logo />
          <p className="mt-4 max-w-xs text-slate-ink">A simple way to sell your digital products and services, for people in Nigeria and across Africa.</p>
          <p className="mt-4 text-slate-ink">
            Questions? <a href={`mailto:${brand.supportEmail}`} className="font-semibold text-brand hover:underline">{brand.supportEmail}</a>
          </p>
          <ThemeToggle className="mt-4 text-sm font-medium text-slate-ink" />
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="font-semibold text-night">{c.title}</p>
            <ul className="mt-3 space-y-2.5">
              {c.links.map(([href, label]) => (
                <li key={href}><Link href={href!} className="text-slate-ink hover:text-night hover:underline">{label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
