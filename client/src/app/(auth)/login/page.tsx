import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { LoginForm } from "./login-form";
import { GoogleButton, Divider } from "@/components/auth/google-button";
import { safeNext } from "@/lib/redirect";
import { brand } from "@/lib/brand";

export const metadata: Metadata = { title: "Log in" };

const ERRORS: Record<string, string> = {
  link_invalid: "That link is invalid or has expired. Request a new one below.",
  oauth_failed: "Google sign-in didn't complete. Please try again.",
  session_expired: "Your session expired. Please log in again.",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <h1 className="font-headline text-3xl tracking-tight text-night">Welcome back</h1>
      <p className="mt-2 text-neutral-600">Log in to manage your store.</p>
      <div className="mt-6 space-y-5">
        {/* Reads ?next and ?error from the URL, so it renders at request time */}
        <Suspense fallback={<FormSkeleton />}>
          <LoginOptions searchParams={searchParams} />
        </Suspense>
      </div>
      <p className="mt-6 text-center text-sm text-neutral-600">
        New to {brand.name}?{" "}
        <Suspense fallback={<span className="font-semibold">Create an account</span>}>
          <CreateAccountFor searchParams={searchParams} />
        </Suspense>
      </p>
    </>
  );
}

const CreateAccount = ({ next }: { next: string }) => (
  <Link href={next === "/dashboard" ? "/signup" : `/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-brand hover:underline">
    Create an account
  </Link>
);
async function CreateAccountFor({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  return <CreateAccount next={safeNext((await searchParams).next)} />;
}

async function LoginOptions({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const errorKey = typeof params.error === "string" ? params.error : undefined;

  return (
    <>
      <GoogleButton next={next} />
      <Divider />
      <LoginForm next={next} initialError={errorKey ? ERRORS[errorKey] : undefined} />
    </>
  );
}

function FormSkeleton() {
  return <div className="h-72 animate-pulse rounded-lg bg-neutral-100" aria-hidden="true" />;
}
