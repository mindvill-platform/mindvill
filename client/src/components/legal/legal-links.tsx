import Link from "next/link";
import { LEGAL_DOCS, LEGAL_ORDER } from "@/content/legal";
import { legalPath } from "@/lib/legal";

/** The legal pages, for site footers */
export function LegalLinks({ className = "", linkClass = "hover:underline" }: { className?: string; linkClass?: string }) {
  return (
    <nav aria-label="Legal" className={`flex flex-wrap gap-x-4 gap-y-1 ${className}`}>
      {LEGAL_ORDER.map((key) => (
        <Link key={key} href={legalPath(key)} className={linkClass}>
          {LEGAL_DOCS[key].short}
        </Link>
      ))}
    </nav>
  );
}
