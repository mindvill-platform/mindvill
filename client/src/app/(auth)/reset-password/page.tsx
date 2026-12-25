import type { Metadata } from "next";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = { title: "Set a new password" };

// Only reachable with a session (from the reset email link); proxy.ts sends others to /login.
export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="font-headline text-3xl font-bold tracking-tight text-night">Set a new password</h1>
      <p className="mt-1 text-sm text-neutral-500">Choose a password you don’t use anywhere else.</p>
      <div className="mt-6">
        <ResetPasswordForm />
      </div>
    </>
  );
}
