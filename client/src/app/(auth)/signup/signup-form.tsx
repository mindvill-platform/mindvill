"use client";

import { useActionState } from "react";
import { signUp, type FormState } from "../actions";
import { Field } from "@/components/ui/field";
import { PasswordField } from "@/components/auth/password-field";
import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { LegalCheckbox } from "@/components/legal/legal-checkbox";

export function SignupForm({ next }: { next: string }) {
  const [state, action] = useActionState<FormState, FormData>(signUp, {});

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.error && <Alert>{state.error}</Alert>}
      <Field
        label="Full name"
        name="fullName"
        autoComplete="name"
        required
        defaultValue={state.values?.fullName}
        errors={state.fieldErrors?.fullName}
      />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        errors={state.fieldErrors?.email}
      />
      <PasswordField errors={state.fieldErrors?.password} />
      <LegalCheckbox errors={state.fieldErrors?.accept} />
      <SubmitButton pendingText="Creating account…">Create account</SubmitButton>
    </form>
  );
}
