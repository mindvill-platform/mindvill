import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SignupForm } from "./signup-form";
import { GoogleButton, Divider } from "@/components/auth/google-button";
import { brand } from "@/lib/brand";
import { safeNext } from "@/lib/redirect";

export const metadata: Metadata = { title: "Create your account" };

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    // Reads ?next from the URL, so it renders at request time
    <Suspense fallback={<div className="h-[36rem] animate-pulse rounded-lg bg-neutral-100" aria-hidden="true" />}>
      <SignupFor searchParams={searchParams} />
    </Suspense>
  );
}

async function SignupFor({ searchParams }: Pick<PageProps<"/signup">, "searchParams">) {
  return <Signup next={safeNext((await searchParams).next)} />;
}

function Signup({ next }: { next: string }) {
  const learning = next.startsWith("/dashboard/academy");
  return (
    <>
      <h1 className="font-headline text-3xl tracking-tight text-night">{learning ? "Create your free account" : `Create your ${brand.name} account`}</h1>
      <p className="mt-2 text-neutral-600">{learning ? "Then carry on with your lesson. Every course in the Academy is free." : "Free to join. You only pay when you make a sale."}</p>
      <div className="mt-6 space-y-5">
        <GoogleButton next={next} label="Sign up with Google" />
        <p className="-mt-2 text-center text-xs text-neutral-500">
          With Google, you&apos;ll be asked to accept the{" "}
          <Link href="/legal/terms" className="underline">terms</Link> and{" "}
          <Link href="/legal/privacy" className="underline">privacy policy</Link> before you start.
        </p>
        <Divider />
        <SignupForm next={next} />
      </div>
      <p className="mt-6 text-center text-sm text-neutral-600">
        Already have an account?{" "}
        <Link href={next === "/dashboard" ? "/login" : `/login?next=${encodeURIComponent(next)}`} className="font-semibold text-brand hover:underline">
          Log in
        </Link>
      </p>
    </>
  );
}
