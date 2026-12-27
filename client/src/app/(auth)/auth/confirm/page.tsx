import { Suspense } from "react";
import type { Metadata } from "next";
import { nextFrom } from "@/lib/redirect";
import { ConfirmForm } from "./confirm-form";

export const metadata: Metadata = { title: "Continue to your account", robots: { index: false }, referrer: "no-referrer" };

const WORDS: Record<string, { title: string; text: string; button: string }> = {
  recovery: { title: "Reset your password", text: "Continue to choose a new password.", button: "Choose a new password" },
  email_change: { title: "Confirm your new email", text: "Continue to use this email for your account.", button: "Confirm the change" },
  email: { title: "You’re almost in", text: "Continue to open your account.", button: "Continue" },
};

/**
 * Where links from our Supabase email templates (emails/) land. The link works once, and some
 * inboxes open every link to scan it, so it's only used up when the person presses the button.
 * Unlike /auth/callback, these links work when the email is opened on another device.
 */
export default function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  return (
    <Suspense fallback={<div className="h-48" />}>
      <Confirm searchParams={searchParams} />
    </Suspense>
  );
}

async function Confirm({ searchParams }: Pick<PageProps<"/auth/confirm">, "searchParams">) {
  const params = await searchParams;
  const one = (key: string) => (typeof params[key] === "string" ? params[key] : "");
  const type = one("type");
  const words = WORDS[type] ?? WORDS.email!;
  return (
    <>
      <h1 className="font-headline text-3xl font-bold tracking-tight text-night">{words.title}</h1>
      <p className="mt-2 text-neutral-600">{words.text}</p>
      <div className="mt-6">
        <ConfirmForm type={type} tokenHash={one("token_hash")} next={nextFrom(one("redirect_to")) ?? ""} button={words.button} />
      </div>
    </>
  );
}
