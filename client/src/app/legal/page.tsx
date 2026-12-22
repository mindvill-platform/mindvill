import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL_DOCS, LEGAL_ORDER } from "@/content/legal";
import { legalPath, versionDate } from "@/lib/legal";
import { brand } from "@/lib/brand";
import { plain } from "@/components/legal/rich-text";

export const metadata: Metadata = { title: "Legal", description: `The terms, policies and notices for ${brand.name}.` };

export default function LegalIndex() {
  return (
    <>
      <h1 className="font-display text-[2.6rem] font-medium leading-none tracking-tight sm:text-6xl">Legal</h1>
      <p className="mt-3 max-w-2xl text-lg text-dust">
        The rules for selling and buying on {brand.name}, in plain words. Each page shows the date of its current version.
      </p>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2 sm:gap-4">
        {LEGAL_ORDER.map((key) => {
          const doc = LEGAL_DOCS[key];
          return (
            <li key={key}>
              <Link href={legalPath(key)} className="block h-full rounded-[1.5rem] border border-sand bg-paper p-5 transition-colors hover:border-forest/40 sm:p-6">
                <p className="font-display text-2xl font-medium">{doc.title}</p>
                <p className="mt-2 text-sm leading-relaxed text-dust">{plain(doc.summary)}</p>
                <p className="mt-3 text-xs font-semibold uppercase tracking-[0.15em] text-dust">Updated {versionDate(key)}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
