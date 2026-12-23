"use client";

// "You'll get about ₦4,675 per sale" under the price field (Addendum A §3: fee visibility). Uses the
// same arithmetic as the server (lib/fees.ts). "About": the provider sets the exact processing fee.
import { feeBreakdown } from "@/lib/fees";
import { brand } from "@/lib/brand";
import { formatAmount, nairaToKobo } from "@/lib/money";
import type { FeeTerms } from "@/lib/api";
import { describeFee } from "@/lib/fee-text";

export function NetPreview({ price, terms }: { price: string; terms: FeeTerms }) {
  const kobo = nairaToKobo(price);
  if (kobo === null || kobo === 0) return null;
  const waived = terms.waiver?.active ?? false;
  const b = feeBreakdown(kobo, terms.config, terms.feePayer, waived, terms.processing);
  const processing = b.processingFee > 0 ? ` The payment provider also takes a processing fee of about ${formatAmount(b.processingFee)} from your share.` : "";
  return (
    <div className="rounded-xl bg-forest/5 px-3.5 py-3 text-sm" aria-live="polite" data-testid="net-preview">
      <p>
        You&apos;ll get {b.processingFee > 0 && "about "}<strong className="font-semibold text-forest">{formatAmount(b.creatorNet)}</strong> per sale
        {b.feePayer === "customer" && !waived && b.platformFee > 0 && <> · the customer pays {formatAmount(b.gross)}</>}
      </p>
      <p className="mt-0.5 text-xs text-neutral-500">
        {waived
          ? `Your launch promotion: ${brand.name} covers the platform fee (normally ${formatAmount(b.fullFee)}) and payment processing.`
          : b.platformFee === 0
            ? `No platform fee on this price.${processing}`
            : `Platform fee ${formatAmount(b.platformFee)} (${describeFee(terms)}), paid by ${b.feePayer === "customer" ? "the customer, on top of your price" : "you, from the price"}.${processing}`}
      </p>
    </div>
  );
}
