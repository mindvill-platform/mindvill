import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Check your email" };

const MESSAGES: Record<string, { title: string; body: string }> = {
  signup: {
    title: "Confirm your email",
    body: "We've sent you a link to confirm your email address. Click it to finish creating your account.",
  },
  "magic-link": {
    title: "Check your email",
    body: "We've sent you a login link. Click it to log in. It expires in 1 hour.",
  },
  reset: {
    title: "Check your email",
    body: "If an account exists for that email, we've sent a link to reset your password.",
  },
};

export default function CheckEmailPage({ searchParams }: PageProps<"/check-email">) {
  return (
    <div className="text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-2xl" aria-hidden="true">
        ✉️
      </div>
      <Suspense fallback={<h1 className="font-headline text-3xl font-bold tracking-tight text-night">Check your email</h1>}>
        <Message searchParams={searchParams} />
      </Suspense>
      <p className="mt-4 text-xs text-neutral-500">
        Can’t find it? Check your spam or promotions folder. Open the link on this same device and browser.
      </p>
      <Link href="/login" className="mt-6 inline-block text-sm font-semibold text-brand hover:underline">
        Back to log in
      </Link>
    </div>
  );
}

async function Message({ searchParams }: Pick<PageProps<"/check-email">, "searchParams">) {
  const { reason } = await searchParams;
  const message = MESSAGES[typeof reason === "string" ? reason : ""] ?? MESSAGES["magic-link"]!;
  return (
    <>
      <h1 className="font-headline text-3xl font-bold tracking-tight text-night">{message.title}</h1>
      <p className="mt-2 text-sm text-neutral-600">{message.body}</p>
    </>
  );
}
