import type { LegalDoc } from "@/lib/legal";

export const privacy: LegalDoc = {
  key: "privacy",
  title: "Privacy policy",
  short: "Privacy",
  summary:
    "What we collect, why, who we share it with, and your rights under the Nigeria Data Protection Act 2023. We don't sell your data.",
  draft: true,
  sections: [
    {
      id: "who",
      heading: "1. Who we are",
      blocks: [
        "{operator} runs {brand} and is responsible for your personal data on it (the \"data controller\"). Where a creator receives their buyers' details to deliver and support a product, the creator is also responsible for how they use them.",
        "Contact us about privacy at {support}.",
      ],
    },
    {
      id: "collect",
      heading: "2. What we collect",
      blocks: [
        {
          list: [
            "**Your account:** name, email, phone number, password (stored only in scrambled form by our sign-in provider), and your Google profile name if you sign in with Google.",
            "**Creators:** your store, products and files, sales, and the bank and identity details needed for payouts. See the [verification policy](/legal/verification).",
            "**Buyers:** your name, email, what you bought and when, and how often you download it.",
            "**Support:** your tickets and messages, and any rating you give.",
            "**Reports:** when you report a product, your email and what you told us.",
            "**Legal records:** which version of our terms and privacy policy you accepted, and when.",
            "**Technical:** sign-in cookies, your browser type, and a scrambled form of your IP address (not the address itself) to stop abuse such as spam reports.",
          ],
        },
        "Card and bank payment details are collected by the payment provider at checkout. {brand} never sees or stores your full card number or PIN.",
      ],
    },
    {
      id: "why",
      heading: "3. Why we use it",
      blocks: [
        {
          list: [
            "**To provide the service** (our contract with you): your account, stores, checkout, delivery, payouts and support.",
            "**To keep {brand} safe** (our legitimate interests, and the law): preventing fraud, verifying creators, reviewing reports, and keeping records of who did what.",
            "**Because the law requires it:** for example, financial and tax records, and anti-money-laundering checks.",
            "**With your consent:** marketing emails, if you ask for them. You can withdraw consent at any time.",
          ],
        },
      ],
    },
    {
      id: "share",
      heading: "4. Who we share it with",
      blocks: [
        {
          list: [
            "**Creators** you buy from get your name, email and purchase, to deliver and support it.",
            "**Payment providers** licensed by the Central Bank of Nigeria, to process payments, settlements and refunds.",
            "**Service providers** that run parts of {brand} for us: hosting and database, file storage, email delivery and identity checks. They may use your data only to provide their service to us.",
            "**OpenAI**, whose AI model runs {brand} AI, our AI product builder. When a creator uses it, we send what they type there and their store's name and description. We don't send buyers' details, so please don't type other people's personal information into it.",
            "**Video hosts**, such as YouTube or Vimeo: when you press play on an Academy lesson, the host sees your IP address and browser, as if you'd visited its site.",
            "**Authorities**, when the law requires it or to prevent fraud or harm.",
          ],
        },
        "We don't sell your personal data, and we don't share it with advertisers.",
      ],
    },
    {
      id: "transfers",
      heading: "5. Data stored outside Nigeria",
      blocks: [
        "Some of our service providers store data on servers outside Nigeria. When data leaves Nigeria, we rely on the safeguards the Nigeria Data Protection Act allows, such as contracts that require the provider to protect it to the same standard.",
      ],
    },
    {
      id: "keep",
      heading: "6. How long we keep it",
      blocks: [
        "We keep your data while your account is open. After you close it, we keep what the law requires, such as sales and financial records, usually for up to six years, plus the records needed to settle disputes. Then we delete or anonymise it. Buyers' purchase records stay as long as they need access to what they bought.",
      ],
    },
    {
      id: "rights",
      heading: "7. Your rights",
      blocks: [
        "Under the Nigeria Data Protection Act 2023 you can:",
        {
          list: [
            "get a copy of the data we hold about you;",
            "have it corrected if it's wrong;",
            "ask us to delete it, where we don't have to keep it by law;",
            "object to, or ask us to limit, how we use it;",
            "receive it in a common format to take elsewhere;",
            "withdraw your consent where we rely on it.",
          ],
        },
        "Write to {support} to use any of these rights. We'll answer within 30 days. If you're unhappy with our answer, you can complain to the Nigeria Data Protection Commission (NDPC).",
      ],
    },
    {
      id: "security",
      heading: "8. Keeping it safe",
      blocks: [
        "We encrypt data in transit, keep product files and identity details private, limit staff access to what each role needs, and log access to sensitive details. No system is perfectly secure: if a breach puts you at risk, we'll tell you and the NDPC as the law requires.",
      ],
    },
    {
      id: "children",
      heading: "9. Children",
      blocks: ["{brand} isn't meant for children under 13, and creators must be 18 or over. If you think a child has given us their data, write to {support} and we'll delete it."],
    },
    {
      id: "cookies",
      heading: "10. Cookies",
      blocks: ["We only use cookies that keep you signed in and the site working. See the [cookie notice](/legal/cookies)."],
    },
    {
      id: "changes",
      heading: "11. Changes",
      blocks: ["When we change this policy, we'll update the date at the top. For important changes, we'll tell you by email or in your dashboard."],
    },
  ],
};
