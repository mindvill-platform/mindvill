import Link from "next/link";
import { LockIcon } from "@/components/dashboard/icons";
import { howToGetIn, type Verdict, type Ways } from "@/lib/course-access";
import { longDate } from "@/lib/dates";
import { primary } from "@/lib/looks";
import { productPath } from "@/lib/site";

/** Why a course is shut for this person, and the one thing to press to get in */
export function WaysIn({ ways, verdict, store, buy }: { ways: Ways; verdict: Verdict; store: { name: string; slug: string }; /** The course's own page, where it's sold */ buy: string }) {
  if (verdict.allowed) return null;
  const closed = verdict.why === "closed";
  const waiting = verdict.why === "waiting";
  const to = closed || waiting ? null
    : ways.access === "purchase" ? { href: buy, label: "See the price" }
    : ways.access === "product" && ways.product?.slug ? { href: productPath(store.slug, ways.product.slug), label: `Get ${ways.product.title}` }
    : ways.community ? { href: `/community/${ways.community.slug}`, label: ways.access === "members" ? `Join ${ways.community.name}` : `Open ${ways.community.name}` }
    : null;
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-sand bg-paper p-5 sm:flex-row sm:items-center sm:p-6">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-accent/10 text-accent"><LockIcon /></span>
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">{closed ? "Not taking new students" : waiting && verdict.opensAt ? `Opens for you on ${longDate.format(new Date(verdict.opensAt))}` : "How to open this course"}</h2>
        <p className="mt-1 text-dust">{closed ? `${store.name} isn’t taking new students right now.` : howToGetIn(ways)}</p>
      </div>
      {to && <Link href={to.href} className={`${primary} max-w-full shrink-0`}><span className="truncate">{to.label}</span></Link>}
    </section>
  );
}
