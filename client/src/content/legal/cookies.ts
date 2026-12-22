import type { LegalDoc } from "@/lib/legal";

export const cookies: LegalDoc = {
  key: "cookies",
  title: "Cookie notice",
  short: "Cookies",
  summary: "{brand} uses only the cookies it needs to keep you signed in. No advertising or tracking cookies.",
  draft: true,
  sections: [
    {
      id: "use",
      heading: "1. What we use",
      blocks: [
        {
          list: [
            "**Sign-in cookies** (their names start with \"sb-\"): keep you signed in and protect your account. Without them you can't log in. They last until you log out, or expire after a period without use.",
            "**A setting on your device:** if you choose to hide amounts on your dashboard, your browser remembers that choice. It never leaves your device.",
          ],
        },
        "We don't use advertising cookies, and we don't let others track you on {brand}.",
      ],
    },
    {
      id: "choices",
      heading: "2. Your choices",
      blocks: [
        "Because these cookies are needed for the site to work, they don't need your consent. You can delete them in your browser settings, which logs you out. If we ever add analytics or other optional cookies, we'll update this notice and ask you first.",
      ],
    },
  ],
};
