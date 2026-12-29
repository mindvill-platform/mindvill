import type { LegalDoc } from "@/lib/legal";

export const terms: LegalDoc = {
  key: "terms",
  title: "Terms of service",
  short: "Terms",
  summary:
    "The rules for using {brand}. Part A is for creators who sell, Part B is for buyers. Creators are the sellers: {brand} runs the platform and never holds anyone's money.",
  draft: true,
  sections: [
    {
      id: "about",
      heading: "1. About these terms",
      blocks: [
        "{brand} is a platform where creators sell digital products and services, such as templates, software, music, study materials, design work and consultations, to buyers in Nigeria and across Africa. {brand} is operated by {operator} (\"{brand}\", \"we\", \"us\").",
        "By creating an account, opening a store or buying on {brand}, you agree to these terms, our [privacy policy](/legal/privacy), our [refund policy](/legal/refunds) and our [prohibited products policy](/legal/prohibited). If you don't agree, please don't use {brand}.",
      ],
    },
    {
      id: "accounts",
      heading: "2. Your account",
      blocks: [
        {
          list: [
            "You must be at least 18 to open a store. Buyers under 18 need a parent or guardian's permission.",
            "Give us true information, and keep it up to date, including your name, email, phone number and bank details.",
            "Keep your password safe. You're responsible for what happens on your account. Tell us straight away at {support} if you think someone else has used it.",
            "One person or business may run more than one store only with our permission.",
          ],
        },
        { note: "{brand} staff will never ask for your password, card PIN, OTP or full BVN by phone, WhatsApp, SMS or social media. Anyone who does is not us." },
      ],
    },
    {
      id: "creators",
      heading: "Part A. Creators",
      blocks: ["This part applies to you when you open a store and sell on {brand}."],
    },
    {
      id: "creator-products",
      heading: "3. What you sell",
      blocks: [
        {
          list: [
            "In these terms, a **product** is anything you sell on {brand}: digital files, an online course, or a service you carry out for the buyer.",
            "Sell only products you made or have the right to sell, and services you're able and allowed to provide. You keep ownership of your work.",
            "Describe each product honestly: what it is, what's included, and what a buyer can expect. Don't promise results you can't back up, such as guaranteed income or exam scores.",
            "Never sell anything on the [prohibited products list](/legal/prohibited).",
            "You give {brand} permission to show, copy and send your product, its cover and description, as far as we need to run your store, deliver to buyers and promote your products on {brand}.",
          ],
        },
      ],
    },
    {
      id: "creator-money",
      heading: "4. Payments, fees and payouts",
      blocks: [
        "Buyers pay through licensed payment providers. {brand} does not hold your money: each payment is split by the provider, your share is settled to the bank account you verified, and {brand}'s fee goes to {brand}. How long settlement takes depends on the provider and your bank, and is shown in your dashboard.",
        {
          list: [
            "Our fees are shown in your dashboard before you publish a product. If we change them, we'll tell you at least 30 days before the change applies to your sales.",
            "Your bank account must be in the same name as your verified identity. See the [verification policy](/legal/verification).",
            "You're responsible for your own taxes on what you earn.",
            "If a sale is refunded or disputed (a chargeback), the amount is recorded against your account and may be recovered from your future sales. You'll see the amount and the reason in your dashboard.",
          ],
        },
      ],
    },
    {
      id: "creator-buyers",
      heading: "5. Looking after your buyers",
      blocks: [
        {
          list: [
            "**If you sell a service:** say what's included and how long it takes before people pay. After they pay, tell them clearly what to do next, start when you said you would, and deliver what you described. If you can't, refund them.",
            "**If you sell a course:** publish the lessons you describe, and keep them available. Selling courses is part of the Pro plan. If your plan ends, you can't add or change lessons or take new students, but people who already have the course keep it, and we go on showing it to them.",
            "Make sure your files open and work, and answer buyers' questions in good time.",
            "Follow the [refund policy](/legal/refunds). You may offer a more generous refund policy than ours, but not a stricter one.",
            "Use buyers' names and emails only to deliver what they bought and to support them. Don't add them to marketing lists unless they agreed to it. Our [privacy policy](/legal/privacy) explains more.",
          ],
        },
      ],
    },
    {
      id: "creator-holds",
      heading: "6. Reviews, holds and takedowns",
      blocks: [
        "To protect buyers and creators, we may review a store, product or sale. We may hold a store or sale, or take down a product, if we reasonably believe it breaks these terms, the law, or puts buyers at risk. We'll tell you why in your dashboard, and you can reply through a support ticket.",
        "We may limit how much a new store can sell, or delay settlement, until you've built a history of clean sales or completed verification.",
      ],
    },
    {
      id: "buyers",
      heading: "Part B. Buyers",
      blocks: ["This part applies to you when you buy a product or service on {brand}."],
    },
    {
      id: "buyer-purchase",
      heading: "7. Who you're buying from",
      blocks: [
        "You buy each product from the creator who sells it. The creator is responsible for the product and its description, and for carrying out any service you pay for. {brand} provides the store, the checkout and delivery, and helps if something goes wrong.",
        "Prices are in naira and include everything you pay, unless the checkout shows otherwise before you pay.",
      ],
    },
    {
      id: "buyer-use",
      heading: "8. What you can do with a product",
      blocks: [
        "When you buy a digital product, you get a personal licence to use it yourself. Unless the creator says otherwise, you may not share, resell, upload or publish it, or pass your download link to others.",
        "Download links are private. To stop links being shared widely, each purchase has a daily download limit. Your purchases are kept in [your library](/library), where you can download them again.",
      ],
    },
    {
      id: "buyer-problems",
      heading: "9. If something goes wrong",
      blocks: [
        "Reply to your receipt email to reach the creator. If they don't sort it out, write to {support}. Refunds follow the [refund policy](/legal/refunds).",
        "Nothing in these terms takes away your rights under the Federal Competition and Consumer Protection Act 2018 or any other consumer protection law that applies to you.",
      ],
    },
    {
      id: "everyone",
      heading: "Part C. Everyone",
      blocks: [],
    },
    {
      id: "conduct",
      heading: "10. Using {brand} fairly",
      blocks: [
        {
          list: [
            "Don't use {brand} for fraud, money laundering, or to deceive anyone.",
            "Don't try to get around our fees, limits or security, or access accounts or data that aren't yours.",
            "Don't copy or scrape the site with automated tools, or put it under heavy load.",
            "Don't harass creators, buyers or our staff.",
          ],
        },
      ],
    },
    {
      id: "ip",
      heading: "11. Copyright and reporting",
      blocks: [
        "If you believe a product uses your work without permission, or breaks our rules, use **Report this product** on its page, or write to {support} with the product link and the details. We review every report, and we take down products that infringe someone's rights or break the law.",
      ],
    },
    {
      id: "closing",
      heading: "12. Closing an account",
      blocks: [
        "You can close your account at any time by writing to {support}. Buyers keep access to what they bought where the law and the creator's rights allow. We may suspend or close an account that seriously or repeatedly breaks these terms. Where we can, we'll warn you first and tell you why.",
      ],
    },
    {
      id: "liability",
      heading: "13. Our responsibility to you",
      blocks: [
        "We work hard to keep {brand} running, but we can't promise it will always be available or error-free. As far as the law allows, we're not responsible for losses that we couldn't reasonably have foreseen, or for a creator's product or a buyer's conduct. Nothing in these terms limits our responsibility where the law doesn't allow it to be limited.",
      ],
    },
    {
      id: "law",
      heading: "14. Disputes and the law",
      blocks: [
        "These terms are governed by the laws of the Federal Republic of Nigeria. If you have a complaint, please contact {support} first: most problems are solved quickly that way. If we can't resolve it, the courts of Nigeria will decide.",
      ],
    },
    {
      id: "changes",
      heading: "15. Changes to these terms",
      blocks: [
        "We'll update these terms when our service or the law changes. For important changes, we'll tell you in advance by email or in your dashboard, and ask you to accept the new version before you carry on selling. The date at the top shows the current version.",
      ],
    },
    {
      id: "contact",
      heading: "16. Contact",
      blocks: ["Questions about these terms? Write to {support}."],
    },
  ],
};
