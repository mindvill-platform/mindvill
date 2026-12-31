"use client";

import { useActionState, useState } from "react";
import type { ProductFormState } from "./actions";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { NetPreview } from "@/components/dashboard/net-preview";
import type { FeeTerms, ProductKind } from "@/lib/api";

type Props = {
  kind: ProductKind;
  isNew?: boolean;
  action: (prev: ProductFormState, formData: FormData) => Promise<ProductFormState>;
  initial?: { title: string; price: string; description: string; nextSteps?: string };
  submitLabel: string;
  pendingLabel: string;
  /** The store's fee terms, for "You'll get …" under the price */
  fees?: FeeTerms | null | undefined;
};

const WORDS: Record<ProductKind, { title: string; example: string; price: string; about: string }> = {
  digital: { title: "Title", example: "e.g. Social media template pack", price: "5,000", about: "What’s in it? Who is it for? What can they do with it?" },
  service: { title: "Name of the service", example: "e.g. Logo and brand kit", price: "50,000", about: "What’s included? How long does it take? What do you need from the client?" },
  course: { title: "Name of the course", example: "e.g. Bread baking for beginners", price: "15,000", about: "What will they be able to do at the end? Who is it for? What do they need to start?" },
};

export function ProductForm({ kind, isNew = false, action, initial, submitLabel, pendingLabel, fees }: Props) {
  const [state, formAction] = useActionState<ProductFormState, FormData>(action, {});
  const values = state.values ?? initial;
  const priceError = state.fieldErrors?.price?.[0];
  const service = kind === "service";
  const words = WORDS[kind];
  const nextError = state.fieldErrors?.nextSteps?.[0];
  const [price, setPrice] = useState(values?.price ?? "");

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      {isNew && <input type="hidden" name="kind" value={kind} />}
      {state.saved && <Alert tone="success">Saved.</Alert>}

      <Field
        label={words.title}
        name="title"
        defaultValue={values?.title}
        maxLength={120}
        required
        placeholder={words.example}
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
            placeholder={words.price}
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
          placeholder={words.about}
          className="block w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base text-neutral-900 placeholder:text-neutral-400 focus:outline-2 focus:outline-brand sm:text-sm"
        />
        {state.fieldErrors?.description && <p className="text-xs text-red-600">{state.fieldErrors.description[0]}</p>}
      </div>

      {service && (
        <div className="space-y-1.5">
          <label htmlFor="nextSteps" className="block text-sm font-medium text-neutral-800">What happens after they pay?</label>
          <textarea
            id="nextSteps"
            name="nextSteps"
            rows={5}
            maxLength={2000}
            defaultValue={values?.nextSteps}
            aria-invalid={Boolean(nextError) || undefined}
            aria-describedby="next-help"
            placeholder="Thank you! Message me on WhatsApp at https://wa.me/234… with your business name. I’ll reply within 24 hours and start on Monday."
            className="block w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base text-neutral-900 placeholder:text-neutral-400 focus:outline-2 focus:outline-brand sm:text-sm"
          />
          <p id="next-help" className={`text-xs ${nextError ? "text-red-600" : "text-neutral-500"}`}>
            {nextError ?? "Only people who have paid see this. Say how to reach you and when you’ll start."}
          </p>
        </div>
      )}

      <SubmitButton pendingText={pendingLabel} className="sm:w-auto sm:px-6">
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
