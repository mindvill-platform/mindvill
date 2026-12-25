import Link from "next/link";
import type { Metadata } from "next";
import { SignupForm } from "./signup-form";
import { GoogleButton, Divider } from "@/components/auth/google-button";
import { brand } from "@/lib/brand";

export const metadata: Metadata = { title: "Create your account" };

export default function SignupPage() {
  return (
    <>
      <h1 className="font-headline text-3xl font-bold tracking-tight text-night">Create your {brand.name} account</h1>
      <p className="mt-2 text-neutral-600">Free to join. You only pay when you make a sale.</p>
      <div className="mt-6 space-y-5">
        <GoogleButton next="/dashboard" label="Sign up with Google" />
        <p className="-mt-2 text-center text-xs text-neutral-500">
          With Google, you&apos;ll be asked to accept the{" "}
          <Link href="/legal/terms" className="underline">terms</Link> and{" "}
          <Link href="/legal/privacy" className="underline">privacy policy</Link> before you start.
        </p>
        <Divider />
        <SignupForm />
      </div>
      <p className="mt-6 text-center text-sm text-neutral-600">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-brand hover:underline">
          Log in
        </Link>
      </p>
    </>
  );
}
