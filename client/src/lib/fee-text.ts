import type { FeeConfig } from "./fees";
import { formatAmount } from "./money";

/** "5% per sale, at most ₦5,000" */
export function describeFee(terms: { config: FeeConfig }) {
  const { percent, flat, cap, flatFrom } = terms.config;
  const parts = [`${percent}%`];
  if (flat) parts.push(`+ ${formatAmount(flat)}`);
  return `${parts.join(" ")} per sale${flat && flatFrom ? ` (no ${formatAmount(flat)} under ${formatAmount(flatFrom)})` : ""}${cap ? `, at most ${formatAmount(cap)}` : ""}`;
}
