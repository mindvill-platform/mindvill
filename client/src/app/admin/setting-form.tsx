"use client";

import { useActionState } from "react";
import { updateSettingAction, type SettingState } from "./actions";

type Props = {
  setting: {
    key: string;
    label: string;
    help: string;
    kind: "percent" | "naira" | "integer" | "choice";
    min?: number;
    max?: number;
    choices?: { value: string; label: string }[];
    value: number | string;
    isDefault: boolean;
  };
  updated: string | null;
};

const field = "block w-full rounded-xl border border-sand bg-paper px-3 py-2 text-sm outline-none focus:border-accent";

export function SettingForm({ setting, updated }: Props) {
  const [state, action, pending] = useActionState<SettingState, FormData>(updateSettingAction, {});
  const saved = setting.kind === "naira" ? String(Number(setting.value) / 100) : String(setting.value);
  // After a rejected save, show what was typed (React resets the form to these defaults)
  const current = state.error && state.values ? state.values.value : saved;
  const reason = state.error && state.values ? state.values.reason : "";

  return (
    <form action={action} className="grid gap-3 p-5 sm:grid-cols-[1fr_minmax(0,18rem)] sm:gap-6">
      <input type="hidden" name="key" value={setting.key} />
      <input type="hidden" name="kind" value={setting.kind} />
      <div>
        <p className="font-semibold">{setting.label}</p>
        <p className="mt-1 text-sm text-dust">{setting.help}</p>
        <p className="mt-1.5 text-xs text-dust">
          {setting.isDefault ? "Using the default" : updated ? `Last changed ${updated}` : "Changed"}
        </p>
      </div>
      <div className="space-y-2">
        {setting.kind === "choice" ? (
          <select key={current} name="value" defaultValue={current} className={field}>
            {setting.choices?.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        ) : (
          <div className="relative">
            {setting.kind === "naira" && <span className="pointer-events-none absolute left-3 top-2 text-sm text-dust">₦</span>}
            <input
              name="value"
              defaultValue={current}
              inputMode="decimal"
              required
              className={`${field} ${setting.kind === "naira" ? "pl-7" : ""} ${setting.kind === "percent" ? "pr-8" : ""}`}
            />
            {setting.kind === "percent" && <span className="pointer-events-none absolute right-3 top-2 text-sm text-dust">%</span>}
          </div>
        )}
        <input name="reason" defaultValue={reason} placeholder="Why are you changing it?" required minLength={5} maxLength={500} className={field} />
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-9 items-center rounded-full bg-forest px-4 text-[0.8rem] font-semibold text-cream hover:bg-forest-soft disabled:opacity-50"
          >
            {pending ? "Saving…" : "Save"}
          </button>
          {state.error && <p role="alert" className="text-sm text-clay">{state.error}</p>}
          {state.ok && !pending && <p role="status" className="text-sm text-forest">Saved</p>}
        </div>
      </div>
    </form>
  );
}
