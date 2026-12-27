/** What the creator picked. system: whatever the phone or laptop is set to. */
export type ThemeChoice = "light" | "dark" | "system";

export const THEME_KEY = "mv:theme";
export const THEME_EVENT = "mv:theme-change";

// Runs before anything is drawn, so a dark dashboard never flashes white. Light until they choose.
export const THEME_SCRIPT = `(function(){var m=window.matchMedia("(prefers-color-scheme: dark)");function f(){var t="light";try{t=localStorage.getItem("${THEME_KEY}")||t}catch(e){}document.documentElement.dataset.theme=t==="dark"||(t==="system"&&m.matches)?"dark":"light"}f();m.addEventListener&&m.addEventListener("change",f);addEventListener("storage",f);addEventListener("${THEME_EVENT}",f)})()`;
