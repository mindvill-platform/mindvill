// Prices are stored in kobo (₦1 = 100 kobo) so there are no rounding errors.

export const MIN_PRICE_KOBO = 10_000; // ₦100

/** 500000 → "₦5,000", 0 → "Free" */
export function formatNaira(kobo: number): string {
  if (kobo === 0) return "Free";
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: kobo % 100 === 0 ? 0 : 2,
  }).format(kobo / 100);
}

/** Like formatNaira, but 0 is "₦0" (for fees and totals, where "Free" reads wrong) */
export function formatAmount(kobo: number): string {
  return kobo === 0 ? "₦0" : (kobo < 0 ? "−" : "") + formatNaira(Math.abs(kobo));
}

/** Millionths of a US dollar → "$1.25". What the AI costs us; creators never see it. */
export const formatUsd = (micros: number) => `$${(micros / 1_000_000).toFixed(2)}`;

/** "5,000" or "₦5000.50" → kobo. Returns null if it isn't a valid amount. */
export function nairaToKobo(input: string): number | null {
  const cleaned = input.replace(/[₦,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

/** 500000 → "5000" for an input field */
export function koboToInput(kobo: number): string {
  return kobo % 100 === 0 ? String(kobo / 100) : (kobo / 100).toFixed(2);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}
