import type { LegalDoc } from "@/lib/legal";

export const refunds: LegalDoc = {
  key: "refunds",
  title: "Refund policy",
  short: "Refunds",
  summary:
    "Refunds are for real problems: a file that doesn't work, a service that wasn't delivered, something that isn't as described, or a payment taken twice. For digital products and courses, ask within 7 days.",
  draft: true,
  sections: [
    {
      id: "default",
      heading: "1. When you can get a refund",
      blocks: [
        "This is {brand}'s standard policy. A creator may offer a more generous one, shown on their product page, but never a stricter one.",
        "**Digital products and online courses.** You can ask for a refund within **7 days** of buying if:",
        {
          list: [
            "a file or lesson doesn't open, and the creator can't fix it within 3 working days of you telling them;",
            "the product is clearly different from its description, for example the wrong book, missing chapters, or a different exam year from the one advertised;",
            "you were charged twice, or charged but never got access;",
            "the product was taken down by {brand} for breaking our rules.",
          ],
        },
        "**Services.** You can ask for a refund if:",
        {
          list: [
            "the creator doesn't start, doesn't deliver by the date you agreed, or stops answering for 3 working days;",
            "what you received is clearly different from the description;",
            "you were charged twice;",
            "you cancel before the creator has started any work.",
          ],
        },
        "For a service, ask within **7 days** of the date it was due. If part of the work was done well, the refund can be for the part that wasn't.",
      ],
    },
    {
      id: "not",
      heading: "2. When refunds usually don't apply",
      blocks: [
        {
          list: [
            "You changed your mind after downloading the product or taking a good part of the course.",
            "The product worked as described but didn't meet your expectations, for example a study guide when you didn't pass an exam.",
            "You bought it by mistake and have already downloaded it.",
            "The service was delivered as described, or you missed a time you had booked without telling the creator.",
          ],
        },
        "If you bought by mistake and haven't downloaded it yet, ask the creator: many will help.",
      ],
    },
    {
      id: "how",
      heading: "3. How to ask",
      blocks: [
        {
          list: [
            "Reply to your receipt email to reach the creator, and say what's wrong.",
            "If the creator doesn't answer within 3 working days, or you can't agree, write to {support} with your receipt. We'll look at it and decide.",
          ],
        },
      ],
    },
    {
      id: "after",
      heading: "4. What happens next",
      blocks: [
        "Refunds go back to the way you paid, through the payment provider. Banks usually take 3 to 10 working days to show the money. When a refund is made, access to the product ends and the download link stops working.",
        "For creators: a refund or chargeback is recorded against your account and recovered from your future sales, as the [terms](/legal/terms) explain.",
      ],
    },
    {
      id: "pro",
      heading: "5. {brand} Pro",
      blocks: [
        "The Pro plan is a payment from a creator to {brand}, so the rules above don't apply to it. **Payments for Pro aren't refundable**, including for time you don't use. Pro never renews by itself, so you're only charged when you choose to pay.",
        "If you were charged twice for the same payment, or charged but never got Pro, write to {support} and we'll put it right.",
      ],
    },
    {
      id: "rights",
      heading: "6. Your legal rights",
      blocks: ["This policy doesn't limit your rights under the Federal Competition and Consumer Protection Act 2018 or other consumer protection law."],
    },
  ],
};
