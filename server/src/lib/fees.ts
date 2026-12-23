// Platform fee arithmetic (Addendum A §3). Pure functions in kobo, so the server and the
// product editor (client/src/lib/fees.ts, a copy) work out exactly the same numbers.
// Keep the two files the same.

export type FeeConfig = { percent: number; flat: number; cap: number }; // percent like 5 or 2.5; flat and cap in kobo, cap 0 = none
export type FeePayer = "creator" | "customer";

/** A fee on a price: percent + flat, at most the cap, never more than the price. */
export function feeOn(price: number, cfg: FeeConfig): number {
  if (price <= 0) return 0;
  const raw = Math.round((price * Math.round(cfg.percent * 100)) / 10_000) + cfg.flat;
  const capped = cfg.cap > 0 ? Math.min(raw, cfg.cap) : raw;
  return Math.min(capped, price);
}

export type FeeBreakdown = {
  listPrice: number; // the product's price
  gross: number; // what the customer pays
  fullFee: number; // the platform fee before any waiver
  platformFee: number; // the platform fee charged
  waivedFee: number; // fullFee - platformFee
  processingFee: number; // the payment provider's fee, as charged to the creator
  creatorNet: number; // what the creator gets
  feePayer: FeePayer;
  feeWaived: boolean;
};

/**
 * What a sale is worth to each side. When the customer pays the platform fee it's added to the
 * price; when the creator pays it comes out of the price. The payment provider's processing fee
 * comes out of the creator's share, never taking it below zero. During a waiver there is no
 * platform fee and Mindvill covers the processing fee too (Addendum A §3).
 * processing: the exact fee in kobo once the provider reports it, or the rates to estimate it from.
 */
export function feeBreakdown(listPrice: number, cfg: FeeConfig, feePayer: FeePayer, waived: boolean, processing: number | FeeConfig): FeeBreakdown {
  const fullFee = feeOn(listPrice, cfg);
  const platformFee = waived ? 0 : fullFee;
  const gross = listPrice + (feePayer === "customer" ? platformFee : 0);
  const share = gross - platformFee;
  const providerFee = typeof processing === "number" ? processing : feeOn(gross, processing);
  const processingFee = waived ? 0 : Math.min(providerFee, share);
  return {
    listPrice,
    gross,
    fullFee,
    platformFee,
    waivedFee: fullFee - platformFee,
    processingFee,
    creatorNet: share - processingFee,
    feePayer,
    feeWaived: waived && fullFee > 0,
  };
}
