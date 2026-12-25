import Link from "next/link";

/** Age and "I agree to the terms and privacy policy", for signup */
export function LegalCheckbox({ errors, name = "accept" }: { errors?: string[] | undefined; name?: string }) {
  const error = errors?.[0];
  return (
    <div>
      <label className="flex items-start gap-2.5 text-sm text-neutral-700">
        <input
          type="checkbox"
          name={name}
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${name}-error` : undefined}
          className="mt-0.5 h-4 w-4 shrink-0 accent-forest"
        />
        <span>
          I&apos;m 18 or over, or I have my parent or guardian&apos;s permission, and I agree to the{" "}
          <Link href="/legal/terms" target="_blank" className="font-semibold text-brand underline-offset-2 hover:underline">
            terms of service
          </Link>{" "}
          and{" "}
          <Link href="/legal/privacy" target="_blank" className="font-semibold text-brand underline-offset-2 hover:underline">
            privacy policy
          </Link>
          , including the refund and prohibited products policies.
        </span>
      </label>
      {error && (
        <p id={`${name}-error`} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
