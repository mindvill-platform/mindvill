"use client";

import { useActionState } from "react";
import Link from "next/link";
import { confirmEmailLink, type FormState } from "../../actions";
import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export function ConfirmForm({ type, tokenHash, next, button }: { type: string; tokenHash: string; next: string; button: string }) {
  const [state, action] = useActionState<FormState, FormData>(confirmEmailLink, {});
  const again = type === "recovery" ? { href: "/forgot-password", label: "Send me a new link" } : { href: "/login", label: "Go to log in" };
  if (state.error)
    return (
      <div className="space-y-4">
        <Alert>{state.error}</Alert>
        <Link href={again.href} className="inline-block text-sm font-semibold text-brand hover:underline">{again.label}</Link>
      </div>
    );
  return (
    <form action={action}>
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="tokenHash" value={tokenHash} />
      <input type="hidden" name="next" value={next} />
      <SubmitButton pendingText="One moment…">{button}</SubmitButton>
    </form>
  );
}
