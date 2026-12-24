export const longDate = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });

/** The time now, for server components (call it after reading the signed-in user, so it's never prerendered) */
export const nowMs = () => Date.now();
