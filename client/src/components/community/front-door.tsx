import Link from "next/link";
import { CoverArt } from "@/components/academy/cover";
import { LockIcon } from "@/components/dashboard/icons";
import { LinkedText } from "@/components/storefront/linked-text";
import { ShareButton } from "@/components/storefront/share-button";
import type { Door } from "@/lib/community";
import { days } from "@/lib/course-access";
import { longDate } from "@/lib/dates";
import { card, primary, secondary } from "@/lib/looks";
import { formatNaira } from "@/lib/money";
import { productPath, siteUrl, storePath } from "@/lib/site";
import { JoinForm } from "./join-form";

export const doorUrl = (slug: string) => `${siteUrl()}/community/${slug}`;
const people = (n: number) => `${n.toLocaleString("en-NG")} ${n === 1 ? "member" : "members"}`;

/** What everyone outside sees: what the place is, and the one way in that fits them */
export function FrontDoor({ slug, door, name }: { slug: string; door: Door; name: string }) {
  const { community: c, store } = door;
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-4 sm:px-6 sm:pt-8">
      <div className="overflow-hidden rounded-3xl bg-night text-white dark:bg-forest">
        <Banner url={c.coverUrl} name={c.name} className="aspect-[16/8] sm:aspect-[16/5]" />
        <div className="p-6 sm:p-10">
          <p className="text-white/75">A community by <Link href={storePath(store.slug)} className="font-semibold text-white underline-offset-2 hover:underline">{store.name}</Link></p>
          <h1 className="mt-2 font-headline text-[2.6rem] leading-none [overflow-wrap:anywhere] sm:text-6xl">{c.name}</h1>
          {c.tagline && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-white/85 [overflow-wrap:anywhere]">{c.tagline}</p>}
          <p className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 font-semibold">
            <span>{people(c.members)}</span>
            {c.courses > 0 && <span>{c.courses} {c.courses === 1 ? "course" : "courses"}</span>}
            <span>{c.access === "free" ? "Free to join" : "Private"}</span>
          </p>
        </div>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <section className={`${card} order-2 p-6 sm:p-8 lg:order-1`}>
          <h2 className="text-xl font-semibold">About this community</h2>
          <LinkedText text={c.about ?? `${store.name} runs this community on Mindvill. Inside you can ask questions, meet other members${c.courses ? ", take courses" : ""} and join live events.`} className="mt-3 leading-relaxed" />
        </section>
        <section className={`${card} order-1 p-6 lg:sticky lg:top-20 lg:order-2`}><Way slug={slug} door={door} name={name} /></section>
      </div>
    </div>
  );
}

export function Banner({ url, name, className }: { url: string | null; name: string; className: string }) {
  return (
    <div className={`overflow-hidden ${className}`}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : <CoverArt index={name.length} className="h-full w-full" />}
    </div>
  );
}

function Way({ slug, door, name }: { slug: string; door: Door; name: string }) {
  const { community: c, store, state, readOnly, signedIn } = door;
  const here = `?next=${encodeURIComponent(`/community/${slug}`)}`;
  if (state === "banned") return <Say title="You can’t join this community">The people who run it have removed you. If you think that’s a mistake, contact {store.name}.</Say>;
  if (readOnly && state !== "removed" && state !== "expired" && c.access === "free") return <Say title="Not taking new members">{store.name} isn’t taking new members right now. Please check back later.</Say>;
  const account = (
    <div className="mt-5 grid gap-2">
      <Link href={`/signup${here}`} className={primary}>Sign up free</Link>
      <Link href={`/login${here}`} className={secondary}>Log in</Link>
    </div>
  );
  if (c.access === "free") {
    if (!signedIn) return <Say title="Join for free">All you need is a free account.{account}</Say>;
    return <Say title={state === "removed" ? "Come back in" : "Join for free"}>Choose the name other members will see.<JoinForm slug={slug} name={name} /></Say>;
  }
  return (
    <>
      <h2 className="flex items-center gap-2 text-lg font-semibold"><LockIcon width={19} height={19} className="text-accent" /> {state === "expired" ? "Your time here has ended" : state === "removed" ? "You’re not a member right now" : "How to get in"}</h2>
      <p className="mt-2 text-dust">
        {state === "expired" && door.expiredAt ? `It ended on ${longDate.format(new Date(door.expiredAt))}. ` : ""}
        {c.products.length ? (state === "expired" ? "Buy one of these again to come back. Your posts and points are still here." : "Buy any of these and you’re in.") : "The products that come with this community aren’t on sale right now."}
      </p>
      {c.products.length > 0 && !readOnly && (
        <ul className="mt-4 space-y-2">
          {c.products.map((p) => (
            <li key={p.slug}>
              <Link href={productPath(store.slug, p.slug)} className="flex items-center gap-3 rounded-xl border border-sand p-3 hover:border-accent/50">
                <span className="h-12 w-12 shrink-0 overflow-hidden rounded-lg"><Banner url={p.coverImageUrl} name={p.title} className="h-full" /></span>
                <span className="min-w-0 flex-1"><span className="line-clamp-2 font-semibold leading-snug">{p.title}</span><span className="text-sm text-dust">{formatNaira(p.price)}{p.accessDays ? ` for ${days(p.accessDays)}` : ""}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!signedIn && <p className="mt-4 text-sm text-dust">Already bought one, or invited? <Link href={`/login${here}`} className="font-semibold text-accent">Log in</Link> or <Link href={`/signup${here}`} className="font-semibold text-accent">sign up</Link> with the same email.</p>}
      {signedIn && state === "none" && <p className="mt-4 text-sm text-dust">Bought it with another email? Log in with that one instead.</p>}
    </>
  );
}

const Say = ({ title, children }: { title: string; children: React.ReactNode }) => <><h2 className="text-lg font-semibold">{title}</h2><div className="mt-2 text-dust">{children}</div></>;

export const ShareDoor = ({ slug, name }: { slug: string; name: string }) => <ShareButton title={name} url={doorUrl(slug)} className="border-sand! bg-paper! text-ink!" />;
