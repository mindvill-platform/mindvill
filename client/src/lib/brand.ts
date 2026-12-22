// Brand values in one place (Addendum A §2): change them in the environment, not in the code.
// NEXT_PUBLIC_ values are written into the site at build time, so redeploy after changing one.
// They must be referenced literally (no process.env[name]).

export const brand = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME || "Mindvill",
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@mindvill.com",
  /**
   * The payout-speed promise shown in marketing copy, e.g. "Paid within 1 hour".
   * Empty until the payment providers confirm what they support (Addendum A §4 and §14):
   * until then the site makes no speed claim at all.
   */
  payoutPromise: process.env.NEXT_PUBLIC_PAYOUT_PROMISE || "",
  /** Positioning (Addendum A §2): for anyone turning an idea into a digital business, not only courses */
  tagline: "Turn what you know into a digital business",
};
