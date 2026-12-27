"use client";

import { useActionState, useState } from "react";
import type { ProductKind } from "@/lib/api";
import { giveAccessAction, type GiveAccessState } from "./actions";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { CopyLinkButton, WhatsAppLink, whatsappText } from "./share-link";

export type GiveableProduct = { id: string; title: string; kind: ProductKind; price: number };

const pill =
  "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors";

export function GiveAccessForm({ products }: { products: GiveableProduct[] }) {
  // A new key mounts a fresh form (and fresh action state) for the next buyer
  const [round, setRound] = useState(0);
  return <GiveAccess key={round} products={products} onNext={() => setRound((r) => r + 1)} />;
}

function GiveAccess({ products, onNext }: { products: GiveableProduct[]; onNext: () => void }) {
  const [state, formAction] = useActionState<GiveAccessState, FormData>(giveAccessAction, {});
  const values = state.values;

  if (state.given) {
    const g = state.given;
    return (
      <div className="space-y-4" aria-live="polite">
        <Alert tone="success">
          {g.buyerName || g.buyerEmail} now has <strong>{g.productTitle}</strong>.{" "}
          {g.emailSent ? `We emailed the link to ${g.buyerEmail}.` : "Send them the link below."}
        </Alert>
        {!g.emailSent && (
          <p className="text-sm text-dust">Emails aren&apos;t switched on yet, so WhatsApp or copy the link to your buyer.</p>
        )}
        <div className="rounded-2xl border border-sand bg-cream p-3">
          <p className="truncate font-mono text-xs text-dust">{g.downloadUrl}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <WhatsAppLink text={whatsappText(g.productTitle, g.downloadUrl, g.buyerName, g.productKind)} className={`${pill} bg-[#1fa855] text-white hover:bg-[#178a45]`} />
            <CopyLinkButton url={g.downloadUrl} className={`${pill} border border-sand bg-paper hover:bg-sand/50`} />
          </div>
        </div>
        <button
          type="button"
          onClick={onNext}
          className="text-sm font-semibold text-accent hover:text-accent-dark"
        >
          Give access to someone else
        </button>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.error && <Alert>{state.error}</Alert>}

      <div className="space-y-1.5">
        <label htmlFor="productId" className="block text-sm font-medium text-neutral-800">
          What they’re getting
        </label>
        <select
          id="productId"
          name="productId"
          defaultValue={values?.productId ?? (products.length === 1 ? products[0]!.id : "")}
          className="block h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-base text-neutral-900 focus:outline-2 focus:outline-brand sm:text-sm"
        >
          <option value="" disabled>
            Choose one
          </option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
        {state.fieldErrors?.productId && <p className="text-xs text-red-600">{state.fieldErrors.productId[0]}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Buyer's email" name="buyerEmail" type="email" inputMode="email" autoComplete="off" required
          placeholder="tolu@gmail.com" defaultValue={values?.buyerEmail} errors={state.fieldErrors?.buyerEmail} />
        <Field label="Buyer's name (optional)" name="buyerName" autoComplete="off" maxLength={100}
          placeholder="Tolu Adebayo" defaultValue={values?.buyerName} errors={state.fieldErrors?.buyerName} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="amount" className="block text-sm font-medium text-neutral-800">
            Amount they paid <span className="font-normal text-neutral-400">(optional)</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-neutral-500">₦</span>
            <input id="amount" name="amount" inputMode="decimal" autoComplete="off" placeholder="0 for a gift"
              defaultValue={values?.amount}
              className="block h-11 w-full rounded-lg border border-neutral-300 bg-white pl-8 pr-3 text-base text-neutral-900 placeholder:text-neutral-400 focus:outline-2 focus:outline-brand sm:text-sm" />
          </div>
          {state.fieldErrors?.amount && <p className="text-xs text-red-600">{state.fieldErrors.amount[0]}</p>}
        </div>
        <Field label="Note to yourself (optional)" name="note" maxLength={300} autoComplete="off"
          placeholder="e.g. Paid by transfer, Opay 14 Dec" defaultValue={values?.note} errors={state.fieldErrors?.note} />
      </div>

      <label className="flex items-center gap-2.5 text-sm text-ink">
        <input type="checkbox" name="sendEmail" defaultChecked={values?.sendEmail ?? true} className="h-4 w-4 accent-[#315cff]" />
        Email them the link
      </label>

      <SubmitButton pendingText="Giving access…" className="sm:w-auto sm:px-6">
        Give access
      </SubmitButton>
    </form>
  );
}
