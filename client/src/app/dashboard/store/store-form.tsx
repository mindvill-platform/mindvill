"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { checkSlug, type SlugCheck, type StoreFormState } from "./actions";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { brand } from "@/lib/brand";
import { slugify, storeLink, SLUG_MAX } from "@/lib/slug";

type Props = {
  action: (prev: StoreFormState, formData: FormData) => Promise<StoreFormState>;
  initial?: { name: string; slug: string; bio: string | null };
  submitLabel: string;
  pendingLabel: string;
};

export function StoreForm({ action, initial, submitLabel, pendingLabel }: Props) {
  const [state, formAction] = useActionState<StoreFormState, FormData>(action, {});
  const [name, setName] = useState(state.values?.name ?? initial?.name ?? "");
  const [slug, setSlug] = useState(state.values?.slug ?? initial?.slug ?? "");
  // New stores: the link follows the name until the seller edits it themselves
  const [slugEdited, setSlugEdited] = useState(Boolean(initial));
  const [check, setCheck] = useState<(SlugCheck & { slug: string }) | null>(null);
  const [, startCheck] = useTransition();
  const latest = useRef(slug);
  // The link as currently saved: the original, or what the seller just saved
  const savedSlug = state.saved ? state.values?.slug : initial?.slug;

  // Check the link a moment after the seller stops typing
  useEffect(() => {
    latest.current = slug;
    if (!slug || slug === savedSlug) return;
    const timer = setTimeout(() => {
      startCheck(async () => {
        const result = await checkSlug(slug);
        if (latest.current === slug) setCheck({ ...result, slug });
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [slug, savedSlug]);

  const unchanged = slug === savedSlug;
  const current = check?.slug === slug ? check : null;
  const slugErrors =
    state.values?.slug === slug && state.fieldErrors?.slug
      ? state.fieldErrors.slug
      : current && !current.available
        ? [current.reason ?? "Not available"]
        : undefined;
  const slugHint = !slug
    ? "Letters, numbers and hyphens."
    : unchanged
      ? "This is your current link."
      : current?.available
        ? "✓ Available"
        : "Checking…";

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      {state.saved && <Alert tone="success">Saved.</Alert>}

      <Field
        label="Store name"
        name="name"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          if (!slugEdited) setSlug(slugify(e.target.value));
        }}
        maxLength={60}
        required
        placeholder="e.g. Ada's Books"
        errors={state.fieldErrors?.name}
      />

      <div className="space-y-1.5">
        <Field
          label="Store link"
          name="slug"
          value={slug}
          onChange={(e) => {
            setSlugEdited(true);
            setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, SLUG_MAX));
          }}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          hint={slugHint}
          errors={slugErrors}
        />
        <p className="text-xs text-neutral-500">
          Buyers will find you at <span className="font-medium text-neutral-800">{storeLink(slug)}</span>
        </p>
        {initial && !unchanged && slug && (
          <p className="text-xs text-amber-700">Your old link will stop working. Update any links you’ve shared.</p>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="bio" className="block text-sm font-medium text-neutral-800">
          About your store <span className="font-normal text-neutral-400">(optional)</span>
        </label>
        <textarea
          id="bio"
          name="bio"
          rows={3}
          maxLength={300}
          defaultValue={state.values?.bio ?? initial?.bio ?? ""}
          placeholder="What do you sell? e.g. Brand design for small businesses, and templates you can edit yourself."
          className="block w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base text-neutral-900 placeholder:text-neutral-400 focus:outline-2 focus:outline-brand sm:text-sm"
        />
        {state.fieldErrors?.bio && <p className="text-xs text-red-600">{state.fieldErrors.bio[0]}</p>}
      </div>

      {!initial && (
        <div>
          <label className="flex items-start gap-2.5 text-sm text-neutral-700">
            <input
              type="checkbox"
              name="adult"
              required
              defaultChecked={state.values?.adult}
              aria-invalid={state.fieldErrors?.adult ? true : undefined}
              aria-describedby={state.fieldErrors?.adult ? "adult-error" : undefined}
              className="mt-0.5 h-4 w-4 shrink-0 accent-forest"
            />
            <span>I&apos;m 18 or over. You need to be to sell on {brand.name}.</span>
          </label>
          {state.fieldErrors?.adult && <p id="adult-error" className="mt-1 text-xs text-red-600">{state.fieldErrors.adult[0]}</p>}
        </div>
      )}

      <SubmitButton pendingText={pendingLabel} className="sm:w-auto sm:px-6">
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
