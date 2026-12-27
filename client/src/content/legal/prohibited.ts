import type { LegalDoc } from "@/lib/legal";

export const prohibited: LegalDoc = {
  key: "prohibited",
  title: "Prohibited products policy",
  short: "Prohibited products",
  summary:
    "What you can't sell on {brand}, whether it's a file or a service. Products on this list are taken down, and serious or repeated cases can close the store.",
  draft: true,
  sections: [
    {
      id: "not-allowed",
      heading: "1. Not allowed",
      blocks: [
        {
          list: [
            "**Leaked or \"expo\" exam material:** real or claimed questions and answers for WAEC, NECO, JAMB/UTME, NABTEB, university or professional exams before or during the exam. Past papers that are lawfully published, and your own practice questions, are fine.",
            "**Other people's work:** software, music, films, templates, books or courses you didn't make and don't have the right to sell, including \"resell rights\" bundles that weren't really licensed to you. Nigeria's Copyright Act 2022 protects creators.",
            "**Cheating for someone:** sitting an exam, or writing coursework or a project that a student will hand in as their own. Teaching, editing and feedback are fine.",
            "**Fraud and scams:** guides to internet fraud (\"yahoo\"), carding, phishing, hacking accounts, bank or BVN fraud, fake payment alerts, or getting around security systems.",
            "**Get-rich promises:** guaranteed returns, Ponzi or pyramid schemes, \"investment\" plans, or forex, crypto or betting signals sold with promised profits.",
            "**Fake documents:** certificates, results, IDs, NIN slips, bank statements, letters of admission or employment, or templates for faking them.",
            "**Personal data:** lists of phone numbers, emails or other people's details, and leaked databases.",
            "**Adult sexual content or services,** and anything that sexualises children, which we report to the authorities.",
            "**Hate and violence:** content that attacks people for their ethnicity, religion, gender or other identity, or encourages violence or terrorism.",
            "**Health claims:** cures, or treatment plans that replace a doctor, for diseases or conditions.",
            "**Illegal or dangerous goods:** instructions for drugs, weapons or explosives, and anything else illegal in Nigeria.",
            "**Physical goods,** and **services that need a licence** you don't have, such as medical care, legal work or investment advice.",
          ],
        },
      ],
    },
    {
      id: "care",
      heading: "2. Allowed with care",
      blocks: [
        {
          list: [
            "**Exam preparation:** fine when it's your own teaching material or lawfully published past questions. Don't claim it contains this year's questions.",
            "**Money and business courses:** fine, but don't promise income. Describe what's taught, not what someone will earn.",
            "**Faith, health and wellness content:** fine as teaching or encouragement, without medical claims.",
          ],
        },
      ],
    },
    {
      id: "enforce",
      heading: "3. What we do",
      blocks: [
        "Anyone can report a product with the **Report** link on its page. We review each report and may take a product down, hold a store, or close it. We tell the creator why in their dashboard, and they can reply through a support ticket. Where the law requires, we report to the authorities.",
      ],
    },
  ],
};
