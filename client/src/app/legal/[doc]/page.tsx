import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LEGAL_DOCS, LEGAL_ORDER } from "@/content/legal";
import { legalPath, versionDate, type Block, type LegalKey } from "@/lib/legal";
import { brand } from "@/lib/brand";
import { plain, RichText } from "@/components/legal/rich-text";

export function generateStaticParams() {
  return LEGAL_ORDER.map((doc) => ({ doc }));
}

const find = (key: string) => (LEGAL_ORDER.includes(key as LegalKey) ? LEGAL_DOCS[key as LegalKey] : null);

export async function generateMetadata({ params }: PageProps<"/legal/[doc]">): Promise<Metadata> {
  const doc = find((await params).doc);
  if (!doc) notFound(); // in metadata, so crawlers get a real 404 status
  return { title: doc.title, description: plain(doc.summary), alternates: { canonical: legalPath(doc.key) } };
}

function BlockView({ block }: { block: Block }) {
  if (typeof block === "string") {
    return (
      <p>
        <RichText text={block} />
      </p>
    );
  }
  if ("list" in block) {
    return (
      <ul className="list-disc space-y-2 pl-5 marker:text-forest/50">
        {block.list.map((item, i) => (
          <li key={i}>
            <RichText text={item} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <p className="rounded-2xl border border-accent/25 bg-accent/5 p-4 font-medium text-ink">
      <RichText text={block.note} />
    </p>
  );
}

export default async function LegalDocPage({ params }: PageProps<"/legal/[doc]">) {
  const doc = find((await params).doc);
  if (!doc) notFound();

  return (
    <div className="grid gap-10 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-14">
      <aside className="hidden lg:block">
        <nav aria-label="On this page" className="sticky top-8 space-y-1 text-sm">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-dust">On this page</p>
          {doc.sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="block rounded-lg px-2 py-1 text-dust hover:bg-sand/50 hover:text-ink">
              {plain(s.heading)}
            </a>
          ))}
          <p className="mb-2 mt-6 text-xs font-semibold uppercase tracking-[0.15em] text-dust">Other pages</p>
          {LEGAL_ORDER.filter((k) => k !== doc.key).map((k) => (
            <Link key={k} href={legalPath(k)} className="block rounded-lg px-2 py-1 text-dust hover:bg-sand/50 hover:text-ink">
              {LEGAL_DOCS[k].title}
            </Link>
          ))}
        </nav>
      </aside>

      <article className="min-w-0 max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-dust">
          {brand.name} · Version of {versionDate(doc.key)}
        </p>
        <h1 className="font-display mt-2 text-[2.4rem] font-medium leading-[1.05] tracking-tight sm:text-5xl">{doc.title}</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink/80">
          <RichText text={doc.summary} />
        </p>
        {doc.draft && (
          <p className="mt-5 rounded-2xl bg-sand/60 p-4 text-sm text-ink/80">
            This is a working draft while our lawyer reviews the final wording. It describes how {brand.name} works today. When the reviewed
            version is published, the date above changes and creators are asked to accept it.
          </p>
        )}

        <div className="mt-10 space-y-10 text-[1.02rem] leading-relaxed text-ink/85">
          {doc.sections.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-8 space-y-3">
              <h2 className="font-display text-2xl font-medium text-ink">{plain(s.heading)}</h2>
              {s.blocks.map((b, i) => (
                <BlockView key={i} block={b} />
              ))}
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
