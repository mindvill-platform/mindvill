import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StorefrontShell } from "@/components/storefront/parts";
import { brand } from "@/lib/brand";
import { Working } from "@/components/ui/working";
import { Recheck } from "./recheck";

export const metadata: Metadata = { title: "Your payment", robots: { index: false, follow: false }, referrer: "no-referrer" };

// Paystack sends the customer back here. The API asks Paystack what happened: nothing in the link is trusted.
export default function CompletePage({ searchParams }: PageProps<"/checkout/complete">) {
  return (
    <StorefrontShell>
      <Suspense fallback={<Message title="Checking your payment"><Working large say="Checking your payment" className="mt-4" /></Message>}>
        <Result searchParams={searchParams} />
      </Suspense>
    </StorefrontShell>
  );
}

type Confirmed = { state: "paid" | "pending" | "failed" | "refunded" | "unknown"; token?: string; productPath?: string };

async function confirm(reference: string): Promise<Confirmed | null> {
  const base = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  try {
    const res = await fetch(`${base}/checkout/confirm`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reference }), cache: "no-store",
    });
    if (res.status === 400) return { state: "unknown" };
    return res.ok ? ((await res.json()) as Confirmed) : null;
  } catch {
    return null;
  }
}

async function Result({ searchParams }: Pick<PageProps<"/checkout/complete">, "searchParams">) {
  const { reference } = await searchParams;
  if (typeof reference !== "string") return <Unknown />;
  const result = await confirm(reference);
  if (result?.state === "paid" && result.token) redirect(`/download/${encodeURIComponent(result.token)}`);

  if (result?.state === "failed") {
    return (
      <Message title="The payment didn't go through">
        <p>You can try again. If your bank shows a debit, wait a little: failed payments are usually returned by the bank.</p>
        <Link href={result.productPath ?? "/"} className="mt-6 inline-flex h-12 items-center rounded-full bg-navy px-6 font-semibold text-frost hover:bg-harbour">
          Try again
        </Link>
        <Reference value={reference} />
      </Message>
    );
  }
  if (result?.state === "refunded") {
    return <Message title="This payment was refunded"><p>The download is no longer available.</p><Reference value={reference} /></Message>;
  }
  if (result?.state === "unknown") return <Unknown />;
  return (
    <Message title="We're confirming your payment">
      <p>Bank transfers can take a few minutes. This page checks again by itself, and we&apos;ll email your download link once it&apos;s confirmed. Please don&apos;t pay twice.</p>
      <Working label="Checking with Paystack" className="mt-6 flex justify-center" />
      <Recheck />
      <Reference value={reference} />
    </Message>
  );
}

function Unknown() {
  return <Message title="We couldn't find that payment"><p>Open the link in your receipt email, or start again from the product page.</p></Message>;
}

function Reference({ value }: { value: string }) {
  return (
    <p className="mt-8 text-sm">
      Need help? Email <a href={`mailto:${brand.supportEmail}`} className="font-semibold text-harbour">{brand.supportEmail}</a> with this reference:{" "}
      <span className="break-all font-mono text-xs text-navy">{value}</span>
    </p>
  );
}

function Message({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-xl pt-12 text-center text-slate-ink sm:pt-16">
      <h1 className="font-display mb-4 text-4xl font-medium tracking-tight text-navy">{title}</h1>
      {children}
    </div>
  );
}
