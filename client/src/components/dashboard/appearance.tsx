"use client";

import type { ComponentType, SVGProps } from "react";
import { chooseTheme, useThemeChoice } from "@/components/theme";
import type { ThemeChoice } from "@/lib/theme";
import { ChevronIcon, MoonIcon, PhoneIcon, SunIcon } from "./icons";

const CHOICES: { value: ThemeChoice; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "Same as device", icon: PhoneIcon },
];

/** A row in the More list that opens to light, dark or the device's own setting */
export function Appearance() {
  const theme = useThemeChoice();
  const current = CHOICES.find((c) => c.value === theme)!;
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-4 hover:bg-sand/40 [&::-webkit-details-marker]:hidden">
        <current.icon className="text-forest" />
        <span className="flex-1 font-medium">Appearance</span>
        <span className="text-sm text-dust">{current.label}</span>
        <ChevronIcon width={17} height={17} className="text-dust transition-transform group-open:rotate-180" />
      </summary>
      <fieldset className="grid grid-cols-3 gap-2 px-5 pb-5 pt-1">
        <legend className="sr-only">Appearance</legend>
        {CHOICES.map((c) => (
          <label
            key={c.value}
            className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-sand px-2 py-4 text-center text-sm font-medium text-dust hover:border-ink/30 has-[:checked]:border-accent has-[:checked]:bg-accent/10 has-[:checked]:text-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
          >
            <input type="radio" name="theme" value={c.value} checked={theme === c.value} onChange={() => chooseTheme(c.value)} className="sr-only" />
            <c.icon width={22} height={22} />
            {c.label}
          </label>
        ))}
      </fieldset>
      <p className="px-5 pb-5 text-xs text-dust">Changes everything on this device only. Your customers see your store in light unless they choose dark themselves.</p>
    </details>
  );
}
