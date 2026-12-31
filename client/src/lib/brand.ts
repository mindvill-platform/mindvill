// Brand values in one place (Addendum A §2): change them in the environment, not in the code.
// NEXT_PUBLIC_ values are written into the site at build time, so redeploy after changing one.
// They must be referenced literally (no process.env[name]).

export const brand = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME || "Mindvill",
  /** The assistant's name, "Mindvill AI". The model behind it is OpenAI's: never say or suggest we made the model. */
  ai: `${process.env.NEXT_PUBLIC_BRAND_NAME || "Mindvill"} AI`,
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@mindvill.com",
  /**
   * The payout-speed promise shown in marketing copy, e.g. "Paid within 1 hour".
   * Empty until the payment providers confirm what they support (Addendum A §4 and §14):
   * until then the site makes no speed claim at all.
   */
  payoutPromise: process.env.NEXT_PUBLIC_PAYOUT_PROMISE || "",
  /**
   * Who runs the platform, as written in the legal pages: the company's registered name, and
   * optionally its RC number and address, e.g. "Mindvill Technologies Ltd (RC 1234567), Lagos".
   */
  operator: process.env.NEXT_PUBLIC_LEGAL_OPERATOR || process.env.NEXT_PUBLIC_BRAND_NAME || "Mindvill",
  /** Positioning: anyone who makes something or offers a skill, not only authors and teachers */
  tagline: "Get paid for what you do",
};
