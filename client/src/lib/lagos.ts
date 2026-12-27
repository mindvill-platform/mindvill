// Time-of-day details for sellers, always in Lagos time (WAT) whatever the server's clock says.

const TZ = "Africa/Lagos";

function lagosParts(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "numeric",
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { hour: get("hour"), year: get("year"), month: get("month"), day: get("day") };
}

export function greeting(now: Date): string {
  const { hour } = lagosParts(now);
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  if (hour >= 17 && hour < 22) return "Good evening";
  return "Working late";
}

/** "Wednesday, 16 December" */
export function lagosDate(now: Date): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(now);
}

// Practical, specific advice. One a day, the same for everyone on a given Lagos date.
const TIPS = [
  "Reply to “How much?” DMs with your product link, not your account number. They pay, you both get a receipt, and you never have to confirm a transfer by hand.",
  "Evenings after work are when people scroll through WhatsApp statuses. Post your product between 7pm and 10pm for a week and compare it with mornings.",
  "Check your cover at thumbnail size. Most buyers first see it in a feed on a small phone screen, so the title needs to be big and short.",
  "Put a screenshot of the inside on your status: one template filled in, a before and after, ten seconds of the track. People buy what they can picture.",
  "Write your description for one person: who it’s for, what they’ll be able to do afterwards, and how long it takes.",
  "Give a small sample away for ₦0 and link the full version inside it. It’s a good way for new people to see your work.",
  "Ask your first three buyers for a one-line review. A screenshot of a real message beats any caption you can write.",
  "A launch price that really ends in 48 hours sells better than a “discount” that never goes away. Say when it ends, then keep your word.",
  "The groups and channels you already run on WhatsApp and Telegram are your warmest audience. Tell them first, before you post anywhere else.",
  "Keep files under 50 MB where you can. Many of your buyers will download on mobile data.",
  "If you sell a service, say how long it takes and what’s included before you say the price. Clear beats cheap.",
  "Say what your product saves: hours, money or mistakes. “Save ₦40,000 on your first website” lands harder than “a web design guide”.",
  "Pin your store link in your Instagram bio, your X profile and your WhatsApp Business catalogue, so every profile visit can become a sale.",
  "Price in naira your audience recognises. If most of your buyers are students, test a lower entry product before your premium one.",
];

export function tipOfTheDay(now: Date): string {
  const { year, month, day } = lagosParts(now);
  const dayNumber = Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
  return TIPS[dayNumber % TIPS.length]!;
}
