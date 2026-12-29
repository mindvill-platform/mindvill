// Admin-configurable values (Addendum A §3 and §23): changed in the admin panel, no release needed.
// Each setting is declared once here with its type, limits and default. A setting that was
// never saved uses its default, so a new setting needs no migration.
import { inArray } from "drizzle-orm";
import { db } from "../db/index.js";
import { platformSettings } from "../db/schema.js";
import { env } from "../env.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Kind = "percent" | "naira" | "integer" | "choice";

type SettingDef = {
  key: string;
  group: string;
  label: string;
  help: string;
  kind: Kind;
  min?: number;
  max?: number;
  choices?: { value: string; label: string }[];
  default: number | string;
};

export const SETTINGS = [
  {
    key: "fees.payer",
    group: "Fees",
    label: "Who pays the platform fee by default",
    help: "Stores can change this for themselves once checkout exists.",
    kind: "choice",
    choices: [
      { value: "creator", label: "Creator (taken from the sale)" },
      { value: "customer", label: "Customer (added at checkout)" },
    ],
    default: "creator",
  },
  {
    key: "fees.ngn.percent",
    group: "Fees",
    label: "Platform fee: percentage (NGN)",
    help: "Mindvill's fee on each sale. The payment provider's processing fee is separate. Nothing is charged before checkout.",
    kind: "percent",
    min: 0,
    max: 30,
    default: 2.75,
  },
  {
    key: "fees.ngn.flat",
    group: "Fees",
    label: "Platform fee: flat amount per sale (NGN)",
    help: "Added to the percentage. ₦0 for none.",
    kind: "naira",
    min: 0,
    max: 1_000_000, // ₦10,000 in kobo
    default: 0,
  },
  {
    key: "fees.ngn.cap",
    group: "Fees",
    label: "Platform fee: cap per sale (NGN)",
    help: "The most the fee can be on one sale. Matters most for high-priced products. ₦0 for no cap.",
    kind: "naira",
    min: 0,
    max: 100_000_000, // ₦1,000,000 in kobo
    default: 500_000, // ₦5,000
  },
  {
    key: "processing.ngn.percent",
    group: "Payment processing (estimate)",
    label: "Processing fee: percentage (NGN)",
    help: "The payment provider's rate, paid by the creator. Only used to show \"You'll get about\" before a sale: each sale is charged the provider's exact fee. Starts at Paystack's published 1.5% + ₦100, at most ₦2,000.",
    kind: "percent",
    min: 0,
    max: 10,
    default: 1.5,
  },
  {
    key: "processing.ngn.flat",
    group: "Payment processing (estimate)",
    label: "Processing fee: flat amount per sale (NGN)",
    help: "Added to the percentage. ₦0 for none.",
    kind: "naira",
    min: 0,
    max: 100_000, // ₦1,000 in kobo
    default: 10_000, // ₦100
  },
  {
    key: "processing.ngn.flatFrom",
    group: "Payment processing (estimate)",
    label: "Processing fee: flat amount starts at (NGN)",
    help: "Sales below this price don't pay the flat amount. Paystack drops its ₦100 under ₦2,500.",
    kind: "naira",
    min: 0,
    max: 10_000_000, // ₦100,000 in kobo
    default: 250_000, // ₦2,500
  },
  {
    key: "processing.ngn.cap",
    group: "Payment processing (estimate)",
    label: "Processing fee: cap per sale (NGN)",
    help: "The most the provider charges on one sale. ₦0 for no cap.",
    kind: "naira",
    min: 0,
    max: 10_000_000, // ₦100,000 in kobo
    default: 200_000, // ₦2,000
  },
  {
    key: "pro.ngn.monthly",
    group: "Pro plan",
    label: "Pro: price for one month (NGN)",
    help: "₦0 means one month isn't on sale. Until a price is set, creators see Pro as coming soon. A change applies to new payments only.",
    kind: "naira",
    min: 0,
    max: 100_000_000, // ₦1,000,000 in kobo
    default: 0,
  },
  {
    key: "pro.ngn.yearly",
    group: "Pro plan",
    label: "Pro: price for one year (NGN)",
    help: "₦0 means one year isn't on sale.",
    kind: "naira",
    min: 0,
    max: 1_000_000_000, // ₦10,000,000 in kobo
    default: 0,
  },
  {
    key: "builder.monthlyCents",
    group: "AI product builder",
    label: "AI allowance per Pro creator each month (US cents)",
    help: "The most the AI may cost us for one creator in one month of their Pro plan. 250 is $2.50. Creators see it as a percentage used. When it runs out, they wait for their next month. 0 closes the builder.",
    kind: "integer",
    min: 0,
    max: 100_000,
    default: 250,
  },
  {
    key: "builder.dailyCents",
    group: "AI product builder",
    label: "AI allowance per Pro creator each day (US cents)",
    help: "Spreads the month out. 25 is $0.25. When a creator reaches it, the builder pauses for them and opens again at midnight, Lagos time. 0 for no daily limit.",
    kind: "integer",
    min: 0,
    max: 100_000,
    default: 25,
  },
  {
    key: "downloads.maxPerDay",
    group: "Delivery",
    label: "Downloads allowed per order in 24 hours",
    help: "Stops a leaked download link from being shared widely.",
    kind: "integer",
    min: 1,
    max: 1000,
    default: env.maxDownloadsPerDay,
  },
  {
    key: "support.firstResponseHours",
    group: "Support",
    label: "First-response target for support tickets (hours)",
    help: "Shown on the support page once tickets exist (open question 6).",
    kind: "integer",
    min: 1,
    max: 168,
    default: 24,
  },
] as const satisfies readonly SettingDef[];

export type SettingKey = (typeof SETTINGS)[number]["key"];
type ValueOf<K extends SettingKey> = Extract<(typeof SETTINGS)[number], { key: K }>["default"] extends number ? number : string;

const byKey = new Map<string, SettingDef>(SETTINGS.map((d) => [d.key, d]));

export function settingDef(key: string): SettingDef | undefined {
  return byKey.get(key);
}

/** Why a value is invalid for this setting, or null if it's fine. */
export function settingProblem(def: SettingDef, value: unknown): string | null {
  if (def.kind === "choice") {
    return def.choices!.some((c) => c.value === value) ? null : "Pick one of the options";
  }
  if (typeof value !== "number" || !Number.isFinite(value)) return "Enter a number";
  if (def.kind !== "percent" && !Number.isInteger(value)) return "Use a whole number";
  if (def.kind === "percent" && Math.round(value * 100) !== value * 100) return "Use at most 2 decimal places";
  if (def.min !== undefined && value < def.min) return `The lowest allowed is ${def.min}`;
  if (def.max !== undefined && value > def.max) return `The highest allowed is ${def.max}`;
  return null;
}

// Cached briefly per server instance: settings are read on hot paths (downloads).
const TTL_MS = 30_000;
let cache: { at: number; values: Map<string, unknown> } | null = null;

async function storedValues(q: Tx | typeof db = db): Promise<Map<string, unknown>> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.values;
  const rows = await q
    .select({ key: platformSettings.key, value: platformSettings.value })
    .from(platformSettings)
    .where(inArray(platformSettings.key, SETTINGS.map((d) => d.key)));
  const values = new Map(rows.map((r) => [r.key, r.value]));
  cache = { at: Date.now(), values };
  return values;
}

export function clearSettingsCache() {
  cache = null;
}

/**
 * A setting's current value: the saved one if it's still valid, otherwise the default. Inside a
 * transaction, pass it as q: refreshing the cache on a second connection can lock up the pool
 * when many transactions run at once.
 */
export async function getSetting<K extends SettingKey>(key: K, q: Tx | typeof db = db): Promise<ValueOf<K>> {
  const def = byKey.get(key)!;
  const stored = (await storedValues(q)).get(key);
  return (stored !== undefined && settingProblem(def, stored) === null ? stored : def.default) as ValueOf<K>;
}

/** Every setting with its definition and current value, for the admin panel. */
export async function listSettings() {
  const stored = await storedValues();
  const rows = await db.select().from(platformSettings);
  const meta = new Map(rows.map((r) => [r.key, r]));
  return SETTINGS.map((def) => {
    const value = stored.get(def.key);
    const valid = value !== undefined && settingProblem(def, value) === null;
    return {
      ...def,
      value: valid ? value : def.default,
      isDefault: !valid,
      updatedAt: meta.get(def.key)?.updatedAt ?? null,
    };
  });
}
