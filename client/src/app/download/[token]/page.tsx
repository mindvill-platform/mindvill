import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CourseHome } from "@/components/academy/course-home";
import { PageFiles } from "@/components/academy/page-files";
import { getDelivery } from "@/lib/delivery";
import { formatBytes, formatNaira } from "@/lib/money";
import { LinkedText } from "@/components/storefront/linked-text";
import { Cover, StorefrontShell } from "@/components/storefront/parts";
import { brand } from "@/lib/brand";
import { storePath } from "@/lib/site";

// Private to the buyer: keep it out of search engines and link previews.
export const metadata: Metadata = {
  title: "Your purchase",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const ERRORS: Record<string, string> = {
  download_limit: "You've reached today's download limit for this purchase. Please try again tomorrow.",
  not_found: "That file isn't available any more. The seller may have replaced it: try the list below.",
  failed: "The download didn't start. Please try again.",
};

const READY = { digital: "Your files are ready.", service: "Your order is confirmed." };

export default function DownloadPage({ params, searchParams }: PageProps<"/download/[token]">) {
  return (
    <StorefrontShell>
      <Suspense fallback={<div className="mx-auto mt-10 h-96 max-w-3xl animate-pulse rounded-3xl bg-frost/70" />}>
        <Purchase params={params} searchParams={searchParams} />
      </Suspense>
    </StorefrontShell>
  );
}

async function Purchase({ params, searchParams }: PageProps<"/download/[token]">) {
  const { token } = await params;
  const { error } = await searchParams;
  const data = await getDelivery(token);
  if (!data) return <InvalidLink />;
  const { order, store, product, files, nextSteps, downloadsLeftToday, lessons } = data;
  const digital = product.kind === "digital";
  const service = product.kind === "service";
  const errorText = typeof error === "string" ? ERRORS[error] : undefined;
  const problem = errorText && <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{errorText}</p>;

  if (product.kind === "course") {
    return (
      <div className="animate-rise mx-auto max-w-4xl space-y-6">
        {problem}
        {!lessons.some((l) => l.done) && <p className="font-headline text-3xl leading-tight">{order.buyerName ? `Thanks, ${order.buyerName.split(" ")[0]}!` : "Thank you!"} Your course is ready.</p>}
        <CourseHome course={product} by={<>by <Link href={storePath(store.slug)} className="font-semibold underline-offset-2 hover:underline">{store.name}</Link></>} pages={lessons} href={(p) => lessonPath(token, p.id)} open>
          <PageFiles files={files} title="Files for the whole course" href={(f) => `/download/${encodeURIComponent(token)}/files/${f.id}`} />
        </CourseHome>
        <Keep email={order.buyerEmail} files={files.length > 0 && downloadsLeftToday < 10 ? `${downloadsLeftToday} downloads left today.` : null} />
        <p className="text-sm text-slate-ink">Questions about a page? Reply to your receipt email to reach {store.name}.</p>
      </div>
    );
  }

  return (
    <div className="animate-rise mx-auto max-w-3xl pt-6 sm:pt-10">
      <h1 className="font-display text-[2.3rem] font-medium leading-[1.05] tracking-tight sm:text-5xl">
        {order.buyerName ? `Thanks, ${order.buyerName.split(" ")[0]}!` : "Thank you!"} {READY[product.kind]}
      </h1>

      <section className="mt-8 overflow-hidden rounded-3xl border border-ice bg-frost shadow-[0_24px_48px_-36px_rgba(11,18,48,0.6)]">
        <div className="flex gap-4 border-b border-ice p-4 sm:gap-5 sm:p-6">
          <div className="w-24 shrink-0 overflow-hidden rounded-2xl sm:w-28">
            <Cover product={product} size="sm" />
          </div>
          <div className="min-w-0 self-center">
            <h2 className="font-display text-xl font-medium leading-snug sm:text-2xl">{product.title}</h2>
            <p className="mt-1 text-sm text-slate-ink">
              from{" "}
              <Link href={storePath(store.slug)} className="font-semibold text-harbour hover:text-navy">
                {store.name}
              </Link>
              {order.amount > 0 && <> · {formatNaira(order.amount)}</>}
            </p>
          </div>
        </div>

        {problem && <div className="mx-4 mt-4 sm:mx-6">{problem}</div>}

        {service && (
          <div className="p-5 sm:p-6">
            <h2 className="font-semibold">What happens next</h2>
            {nextSteps && <LinkedText text={nextSteps} className="mt-2 text-lg leading-relaxed" />}
            <p className="mt-4 text-sm text-slate-ink">Questions? Reply to your receipt email to reach {store.name}.</p>
          </div>
        )}
        {(digital || files.length > 0) && (
        <ul className={`divide-y divide-ice ${digital ? "" : "border-t border-ice"}`}>
          {files.map((file) => (
            <li key={file.id} className="flex items-center gap-3 px-4 py-4 sm:px-6">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-mist text-xs font-bold uppercase text-harbour">
                {extension(file.fileName) || "file"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{file.fileName}</p>
                <p className="text-sm text-slate-ink">{formatBytes(file.sizeBytes)}</p>
              </div>
              {/* A plain link (no prefetch): each click is counted as a download */}
              <a
                href={`/download/${encodeURIComponent(token)}/files/${file.id}`}
                className="inline-flex h-11 shrink-0 items-center rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark"
                aria-label={`Download ${file.fileName}`}
              >
                Download
              </a>
            </li>
          ))}
          {files.length === 0 && (
            <li className="px-6 py-8 text-center text-slate-ink">
              The seller is updating these files. Please check back soon, or reply to your receipt email to ask them.
            </li>
          )}
        </ul>
        )}
      </section>

      <div className="mt-6"><Keep email={order.buyerEmail} files={files.length > 0 && downloadsLeftToday < 10 ? `${downloadsLeftToday} downloads left today.` : null} /></div>
    </div>
  );
}

/** How to get back here */
function Keep({ email, files }: { email: string; files: string | null }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-3xl bg-frost/70 p-5 text-sm leading-relaxed text-slate-ink">
        <p className="font-semibold text-navy">Keep this link</p>
        <p className="mt-1">
          It&apos;s yours and works on any phone or laptop. Bookmark it, or find it again in your email.{" "}
          {files}
        </p>
      </div>
      <div className="rounded-3xl bg-frost/70 p-5 text-sm leading-relaxed text-slate-ink">
        <p className="font-semibold text-navy">All your purchases in one place</p>
        <p className="mt-1">
          <Link href="/library" className="font-semibold text-harbour hover:text-navy">
            Log in or sign up
          </Link>{" "}
          with <span className="font-medium text-navy">{email}</span> to see everything you&apos;ve bought on {brand.name}.
        </p>
      </div>
    </div>
  );
}

const lessonPath = (token: string, id: string) => `/download/${encodeURIComponent(token)}/lessons/${id}`;

function InvalidLink() {
  return (
    <div className="mx-auto max-w-xl pt-16 text-center">
      <h1 className="font-display text-4xl font-medium tracking-tight">This link isn&apos;t working</h1>
      <p className="mt-4 text-slate-ink">
        Check that you copied the whole link from your email. If the order was refunded or cancelled, the link stops working.
        Bought with your email? Your purchases are also in your{" "}
        <Link href="/library" className="font-semibold text-harbour hover:text-navy">
          library
        </Link>
        .
      </p>
    </div>
  );
}

function extension(name: string) {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1, dot + 5) : "";
}
