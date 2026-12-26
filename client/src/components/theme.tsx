"use client";

import { useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "@/components/dashboard/icons";
import { THEME_EVENT, THEME_KEY, type ThemeChoice } from "@/lib/theme";

function subscribe(onChange: () => void) {
  const device = matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener("storage", onChange);
  window.addEventListener(THEME_EVENT, onChange);
  device.addEventListener("change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(THEME_EVENT, onChange);
    device.removeEventListener("change", onChange);
  };
}
function read(): ThemeChoice {
  const saved = localStorage.getItem(THEME_KEY);
  return saved === "dark" || saved === "system" ? saved : "light";
}
export function chooseTheme(theme: ThemeChoice) {
  localStorage.setItem(THEME_KEY, theme);
  window.dispatchEvent(new Event(THEME_EVENT)); // the script in the page head switches the colours
}
/** What they picked: light, dark or the device's own setting */
export const useThemeChoice = () => useSyncExternalStore(subscribe, read, () => "light" as const);

/** For the foot of public pages, where there's no settings page to put this in */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const dark = useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === "dark", () => false);
  const Icon = dark ? SunIcon : MoonIcon;
  return (
    <button type="button" onClick={() => chooseTheme(dark ? "light" : "dark")} className={`inline-flex items-center gap-1.5 hover:underline ${className}`}>
      <Icon width={15} height={15} /> {dark ? "Light mode" : "Dark mode"}
    </button>
  );
}
