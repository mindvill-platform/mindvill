"use client";

import { useState } from "react";
import { CheckIcon, EyeIcon, EyeOffIcon } from "@/components/dashboard/icons";

const MIN = 8;

/** A new password, with a way to see it and a tick once it's long enough */
export function PasswordField({ errors }: { errors?: string[] | undefined }) {
  const [shown, setShown] = useState(false);
  const [length, setLength] = useState(0);
  const error = length < MIN ? errors?.[0] : undefined;
  const enough = length >= MIN;
  return (
    <div className="space-y-1.5">
      <label htmlFor="password" className="block text-sm font-medium text-neutral-800">Password</label>
      <div className="relative">
        <input
          id="password"
          name="password"
          type={shown ? "text" : "password"}
          autoComplete="new-password"
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={MIN}
          onChange={(e) => setLength(e.target.value.length)}
          aria-invalid={error ? true : undefined}
          aria-describedby="password-rule"
          className={`block h-11 w-full rounded-lg border bg-white pl-3 pr-12 text-base text-neutral-900 focus:outline-2 focus:outline-offset-0 sm:text-sm ${error ? "border-red-500 focus:outline-red-500" : "border-neutral-300 focus:outline-brand"}`}
        />
        <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} aria-label="Show password" className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-neutral-500 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-brand">
          {shown ? <EyeOffIcon width={18} height={18} /> : <EyeIcon width={18} height={18} />}
        </button>
      </div>
      <p id="password-rule" className={`flex items-center gap-1.5 text-xs ${error ? "text-red-600" : enough ? "font-medium text-[#0d6a4b]" : "text-neutral-500"}`}>
        {enough && <CheckIcon width={14} height={14} strokeWidth={2.5} />}
        {error ?? "At least 8 characters"}
      </p>
    </div>
  );
}
