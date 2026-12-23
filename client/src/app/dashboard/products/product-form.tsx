"use client";

import { useActionState, useState } from "react";
import type { ProductFormState } from "./actions";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { NetPreview } from "@/components/dashboard/net-preview";
import type { FeeTerms } from "@/lib/api";

type Props = {
  action: (prev: ProductFormState, formData: FormData) => Promise<ProductFormState>;
  initial?: { title: string; price: string; description: string };
  submitLabel: string;
  pendingLabel: string;
  /** The store's fee terms, for "You'll get …" under the price */
  fees?: FeeTerms | null | undefined;
};

export function ProductForm({ action, initial, submitLabel, pendingLabel, fees }: Props) {
  const [state, formAction] = useActionState<ProductFormState, FormData>(action, {});
  const values = state.values ?? initial;
  const priceError = state.fieldErrors?.price?.[0];
  const [price, setPrice] = useState(values?.price ?? "");

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      {state.saved && <Alert tone="success">Saved.</Alert>}

      <Field
        label="Title"
        name="title"
        defaultValue={values?.title}
        maxLength={120}
        required
        placeholder="e.g. The Lagos Side-Hustle Playbook"
        errors={state.fieldErrors?.title}
      />

      <div className="space-y-1.5">
        <label htmlFor="price" className="block text-sm font-medium text-neutral-800">
          Price
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-neutral-500">₦</span>
          <input
            id="price"
            name="price"
            inputMode="decimal"
            autoComplete="off"
            defaultValue={values?.price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="5,000"
            aria-invalid={Boolean(priceError) || undefined}
            aria-describedby="price-help"
            className={`block h-11 w-full rounded-lg border bg-white pl-8 pr-3 text-base text-neutral-900 placeholder:text-neutral-400 focus:outline-2 sm:text-sm ${
              priceError ? "border-red-500 focus:outline-red-500" : "border-neutral-300 focus:outline-brand"
            }`}
          />
        </div>
        <p id="price-help" className={`text-xs ${priceError ? "text-red-600" : "text-neutral-500"}`}>
          {priceError ?? "In naira. Minimum ₦100, or 0 to give it away free."}
        </p>
        {fees && !priceError && <NetPreview price={price} terms={fees} />}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="description" className="block text-sm font-medium text-neutral-800">
          Description <span className="font-normal text-neutral-400">(optional)</span>
        </label>
        <textarea
          id="description"
          name="description"
          rows={6}
          maxLength={5000}
          defaultValue={values?.description}
          placeholder="What will buyers get? Who is it for? What will they be able to do after?"
          className="block w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base text-neutral-900 placeholder:text-neutral-400 focus:outline-2 focus:outline-brand sm:text-sm"
        />
        {state.fieldErrors?.description && <p className="text-xs text-red-600">{state.fieldErrors.description[0]}</p>}
      </div>

      <SubmitButton pendingText={pendingLabel} className="sm:w-auto sm:px-6">
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
