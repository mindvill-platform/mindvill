import type { LegalDoc } from "@/lib/legal";

export const verification: LegalDoc = {
  key: "verification",
  title: "Verification policy",
  short: "Verification",
  summary:
    "Why and how we check who creators are before money is settled to them. The more you sell, the more we check, and every tier and limit is shown up front.",
  draft: true,
  sections: [
    {
      id: "why",
      heading: "1. Why we verify creators",
      blocks: [
        "Verification protects buyers from fraud and makes sure each creator's money goes to the right person. Our payment providers, and Nigerian anti-money-laundering rules, also require it.",
      ],
    },
    {
      id: "tiers",
      heading: "2. Tiers",
      blocks: [
        {
          list: [
            "**Starter:** a verified email and phone number, and a bank account in your own name. Lets you sell up to the Starter limit.",
            "**Verified individual:** identity verification with your BVN or NIN, through a licensed identity provider. Raises your limit.",
            "**Business:** your CAC registration documents. For higher limits, or if you sell as a company.",
          ],
        },
        "The limits for each tier are shown in your dashboard, with how close you are to yours and what unlocks the next tier. We never ask an individual for business documents unless you choose the Business tier or need a limit above the Verified tier.",
      ],
    },
    {
      id: "name-match",
      heading: "3. Your bank account",
      blocks: [
        "The name on your bank account must match your verified name. We check it with the bank's name-enquiry service. If it doesn't match, settlement is paused until it's fixed.",
      ],
    },
    {
      id: "data",
      heading: "4. How we protect your details",
      blocks: [
        "Identity details are encrypted. Only {brand} staff with an admin role can see them, and every time they do, it is logged. We use them only for verification, fraud prevention and what the law requires. See the [privacy policy](/legal/privacy).",
        { note: "We will never ask for your BVN, NIN, PIN or OTP by phone, WhatsApp, SMS or social media. Verification happens only inside your {brand} dashboard." },
      ],
    },
    {
      id: "reviews",
      heading: "5. Reviews and holds",
      blocks: [
        "If something doesn't match, or a sale looks unusual, we may ask for more information and pause settlement while you reply. We tell you why in your dashboard and you can respond through a support ticket.",
      ],
    },
  ],
};
