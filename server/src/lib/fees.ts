// Platform fee arithmetic (Addendum A §3). Pure functions in kobo, so the server and the
// product editor (client/src/lib/fees.ts, a copy) work out exactly the same numbers.
// Keep the two files the same.

export type FeeConfig = { percent: number; flat: number; cap: number }; // percent like 5 or 2.5; flat and cap in kobo, cap 0 = none
export type FeePayer = "creator" | "customer";

/** The platform fee on a price, before any waiver: percent + flat, at most the cap, never more than the price. */
export function platformFeeFor(price: number, cfg: FeeConfig): number {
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
  creatorNet: number; // what the creator gets
  feePayer: FeePayer;
  feeWaived: boolean;
};

/**
 * What a sale is worth to each side. When the customer pays the fee it's added to the price;
 * when the creator pays it comes out of the price. A waiver charges no platform fee at all.
 * Payment-provider fees are Mindvill's cost and don't change the creator's net.
 */
export function feeBreakdown(listPrice: number, cfg: FeeConfig, feePayer: FeePayer, waived: boolean): FeeBreakdown {
  const fullFee = platformFeeFor(listPrice, cfg);
  const platformFee = waived ? 0 : fullFee;
  return {
    listPrice,
    gross: listPrice + (feePayer === "customer" ? platformFee : 0),
    fullFee,
    platformFee,
    waivedFee: fullFee - platformFee,
    creatorNet: listPrice - (feePayer === "creator" ? platformFee : 0),
    feePayer,
    feeWaived: waived && fullFee > 0,
  };
}
