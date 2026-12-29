// The suggestions on the AI builder's start page: a few things this creator could make next, picked by
// rules from their own store, products, sales, unfinished chats and the time of year. No AI is asked,
// so they cost nothing and nothing leaves our server until the creator sends one.
//
// Every rule that fits adds ideas with a score. The best ones are shown three at a time, each from a
// different rule, and each says why it's there. That reason has to be true: it's worked out from the
// same facts. Scores move a little from day to day, so the page doesn't go stale.
import { createHash } from "node:crypto";
import { and, count, eq, gt, gte, inArray, isNull } from "drizzle-orm";
import { db } from "../db/index.js";
import { builderChats, builderMessages, orders, productFiles, products, stores } from "../db/schema.js";

type Icon = "resume" | "store" | "best" | "write" | "season" | "topic" | "service" | "free" | "step" | "ask";
/** text goes into the message box. An idea with a chatId opens that chat instead. */
export type Idea = { id: string; icon: Icon; label: string; why: string; text: string | null; chatId: string | null };

export type IdeaFacts = {
  store: { name: string; bio: string | null } | null;
  products: { title: string; description: string | null; kind: string; price: number; status: string; imported: boolean; files: number; sales: number }[];
  chats: { id: string; title: string; updatedAt: Date; productId: string | null; sections: number; written: number }[];
  /** The first message of each chat, so an idea they've used isn't offered again */
  used: string[];
};

export const SALES_DAYS = 90;
const PER_PAGE = 3;
const MAX_IDEAS = 9;
const DAY = 86_400_000;

// ---------- What a store is about ----------
type Topic = { name: string; words: RegExp; ideas: string[] };
const words = (list: string) => new RegExp(`\\b(?:${list})\\b`, "gi");

const TOPICS = {
  exams: { name: "exam prep", words: words("jamb|utme|waec|wassce|neco|post[- ]utme|past questions?|exams?|gce|ielts|toefl|syllabus|students?|study|tutorials?|lessons?"), ideas: [
    "A 30-day study timetable for students writing JAMB",
    "A WAEC essay writing workbook with sample answers and a marking guide",
    "A revision checklist for each JAMB subject, topic by topic",
    "A guide for parents helping a child prepare for exams at home"] },
  teaching: { name: "teaching and children", words: words("teachers?|teaching|schools?|classrooms?|kids?|child(?:ren)?|phonics|nursery|primary|parents?|parenting|mums?|moms?|toddlers?|homeschool\\w*"), ideas: [
    "A holiday activity workbook for children aged 5 to 8",
    "Lesson note templates for primary school teachers",
    "A morning and bedtime routine planner for busy parents",
    "A phonics practice workbook parents can use at home"] },
  baking: { name: "baking", words: words("cakes?|bak(?:e|er|ers|es|ing|ery)|pastr(?:y|ies)|cupcakes?|bread|icing|fondant|chin ?chin"), ideas: [
    "A cake pricing workbook for home bakers, with costs in naira",
    "A cake order form and deposit agreement pack for bakers",
    "A guide to selling your first 20 cakes from home",
    "A beginner’s guide to baking without an oven"] },
  food: { name: "food", words: words("foods?|cook(?:ing|s|ery|book)?|recipes?|meals?|kitchen|catering|caterers?|jollof|soups?|small chops|snacks?|restaurants?|diet|nutrition"), ideas: [
    "A one-month family meal planner using market prices",
    "A guide to starting a small chops business from home",
    "A menu and quotation template pack for caterers",
    "A cookbook of 25 quick weekday meals for people who work late"] },
  fashion: { name: "fashion", words: words("fashion|tailor(?:s|ing)?|sew(?:ing)?|ankara|aso ?ebi|agbada|clothes|clothing|dress(?:es)?|gowns?|styl(?:e|ist|ing)|fabrics?|patterns?|bags?|shoes?|jewel(?:le)?ry|crochet|knitting"), ideas: [
    "A measurement and order book for tailors, ready to print",
    "50 WhatsApp messages that help a fashion vendor close sales",
    "A pricing workbook for fashion designers, from fabric to finishing",
    "A content planner for a small fashion brand"] },
  beauty: { name: "beauty", words: words("beauty|make-?up|mua|hair(?:dress\\w*|styl\\w*)?|braids?|wigs?|nails?|lash(?:es)?|skin ?care|spa|salon|barb(?:er|ers|ing)|gele"), ideas: [
    "A booking policy and price list template pack for beauty businesses",
    "A pricing workbook for hairdressers and make-up artists",
    "A bridal make-up planning checklist, from first call to the big day",
    "A guide to getting your first ten beauty clients in your area"] },
  money: { name: "money", words: words("money|budget(?:s|ing)?|sav(?:e|ing|ings)|financ(?:e|es|ial)|debts?|ajo|esusu|salary|invest(?:ing|ment|ments)?|bookkeeping|accounting|tax(?:es)?"), ideas: [
    "A budget workbook for people on a monthly salary",
    "A 12-week ajo and savings planner",
    "A simple record book for small shops: sales, expenses and debts",
    "A debt payoff planner with a page for each month"] },
  business: { name: "business", words: words("business(?:es)?|entrepreneurs?|sme|smes|startups?|vendors?|shop|trad(?:e|er|ers|ing)|freelanc\\w*|clients?|proposals?|invoices?|grants?|importation|logistics|hustle|career|cv|resume|jobs?"), ideas: [
    "Invoice, quote and receipt templates for freelancers",
    "Polite messages for asking customers to pay what they owe",
    "A business plan workbook for a small shop",
    "A client welcome pack for freelancers, with a contract and a price page"] },
  marketing: { name: "marketing", words: words("marketing|social media|instagram|tiktok|facebook|whatsapp|content|captions?|ads|adverts?|influencers?|brand(?:s|ing)?|copywrit\\w*|sales"), ideas: [
    "A 30-day content planner for small businesses on Instagram and WhatsApp",
    "100 caption ideas for vendors, sorted by what they sell",
    "A product launch checklist for selling on WhatsApp Status",
    "Reply templates for customers who ask “How much?” and go quiet"] },
  design: { name: "design", words: words("design(?:s|er|ers|ing)?|graphics?|logos?|flyers?|canva|photoshop|figma|ui|ux|illustrat\\w*|fonts?"), ideas: [
    "A client brief and revision policy pack for designers",
    "A workbook that helps small brands choose their colours, fonts and tone",
    "A pricing guide for new freelance designers in Nigeria",
    "A flyer planning checklist business owners can fill in before they brief a designer"] },
  tech: { name: "tech", words: words("tech|cod(?:e|ing)|programm\\w*|software|web(?:site|sites)?|developers?|python|javascript|data|excel|spreadsheets?|ai|cyber\\w*|apps?|computers?|laptops?|phones?|gadgets?"), ideas: [
    "A 90-day plan for learning a tech skill while working full time",
    "A guide to buying a used laptop or phone without getting cheated",
    "A project brief template pack for people hiring a web developer",
    "50 AI prompts for small business owners, with examples to copy"] },
  photo: { name: "photo and video", words: words("photo(?:s|graphy|grapher|graphers|shoots?)?|video(?:s|graphy|grapher)?|camera|lightroom|presets?|film(?:s|ing|making)?|edit(?:ing|ors?)|reels?|content creat\\w*"), ideas: [
    "A shoot planning pack: client questions, shot list and contract",
    "A guide to taking good product photos with your phone",
    "A wedding shot list for photographers at Nigerian ceremonies",
    "A pricing workbook for photographers and video editors"] },
  music: { name: "music", words: words("music(?:ians?)?|beats?|songs?|sing(?:ers?|ing)|producers?|mixing|afrobeats?|piano|guitar|drums?|choir|dj|studio"), ideas: [
    "A song release checklist for independent artists",
    "A beginner’s practice planner for learning an instrument",
    "A split sheet and beat licence template pack for producers",
    "A guide to getting booked for your first paid shows"] },
  health: { name: "health and fitness", words: words("fitness|workouts?|gym|weight|yoga|health(?:y)?|wellness|nurs(?:e|es|ing)|pregnan\\w*|sleep|mental|self[- ]care|therap(?:y|ist)"), ideas: [
    "A 28-day home workout planner that needs no equipment",
    "A healthy eating planner using food from a Nigerian market",
    "A walking and habit tracker for people who sit all day",
    "A self-care workbook for people with demanding jobs"] },
  faith: { name: "faith", words: words("church|christian|bible|prayers?|devotional|gospel|jesus|faith|islam(?:ic)?|muslims?|qur'?an|mosque|dua|sermons?"), ideas: [
    "A 30-day prayer journal with space to write each day",
    "A family devotional planner for the month",
    "A small group leader’s workbook with discussion questions",
    "A planning pack for church or mosque events, with checklists"] },
  farming: { name: "farming", words: words("farm(?:s|er|ers|ing)?|agric\\w*|poultry|chickens?|fish(?:ery)?|catfish|crops?|garden(?:s|ing)?|livestock|goats?|snails?|pepper"), ideas: [
    "A record book for small poultry farms: feed, eggs, losses and sales",
    "A guide to growing peppers in sacks on a balcony",
    "A startup cost workbook for a small catfish farm",
    "A planting calendar for backyard gardeners"] },
  events: { name: "events", words: words("events?|weddings?|owambe|part(?:y|ies)|decor(?:ation|ator|ators)?|planners? for (?:weddings?|events?)|mc|bridal|brides?|birthdays?|ushers?"), ideas: [
    "A workbook that helps couples plan an owambe without debt",
    "An event vendor contract and checklist pack",
    "A wedding day timeline planner, from morning prayers to the after-party",
    "A budget planner for birthdays and naming ceremonies"] },
  property: { name: "property and homes", words: words("propert(?:y|ies)|real estate|landlords?|tenants?|tenancy|rent(?:s|al|als|ing)?|house|interior|shortlets?|apartments?|architect\\w*"), ideas: [
    "Tenancy and handover checklists for small landlords",
    "A guide to renting your first flat without getting scammed",
    "A moving house planner with a budget page",
    "A house rules and guest guide template for shortlet hosts"] },
  travel: { name: "travel", words: words("travel\\w*|visas?|japa|relocat\\w*|tour(?:s|ist|ism)?|flights?|abroad|scholarships?"), ideas: [
    "A document checklist and timeline for people planning to study abroad",
    "A weekend trip planner for places to visit in Nigeria",
    "A relocation budget workbook, from flights to the first three months",
    "A scholarship application tracker with essay planning pages"] },
  writing: { name: "writing", words: words("writ(?:e|er|ers|ing)|books?|novels?|stories|story|poet(?:s|ry)?|poems?|author|publish(?:ing)?|journal(?:s|ing)?"), ideas: [
    "A workbook for planning and finishing your first book",
    "A 60-day journal with a question for each day",
    "A guide to publishing and selling your own ebook",
    "A character and plot planning pack for storytellers"] },
} satisfies Record<string, Topic>;
type TopicKey = keyof typeof TOPICS;

/** The topics a store is about, strongest first, each with what gave it away */
export function topicsOf({ store, products: list }: Pick<IdeaFacts, "store" | "products">) {
  const hits = (re: RegExp, text: string | null | undefined) => new Set((text ?? "").toLowerCase().match(re)).size;
  return (Object.keys(TOPICS) as TopicKey[])
    .map((key) => {
      const { words: re } = TOPICS[key];
      const fromProducts = list.map((p) => ({ title: p.title, live: p.status === "published", score: hits(re, p.title) * (3 + Math.min(p.sales, 6) / 2) + Math.min(hits(re, p.description), 2) * 0.5 }));
      const said = hits(re, store?.bio) * 2.5 + hits(re, store?.name) * 2;
      const top = fromProducts.reduce<(typeof fromProducts)[number] | null>((a, b) => (b.score > (a?.score ?? 0) ? b : a), null);
      const why = top && top.score >= 3 ? `${top.live ? "Because you sell" : "Goes with your draft"} “${short(top.title)}”`
        : said ? `Because your store is about ${TOPICS[key].name}`
          : "";
      return { key, why, score: said + fromProducts.reduce((sum, p) => sum + p.score, 0) };
    })
    .filter((t) => t.why && t.score >= 2)
    .sort((a, b) => b.score - a.score);
}

// ---------- The time of year ----------
type Season = { id: string; topics: TopicKey[] | null; on: (at: LagosDate) => boolean; idea: (at: LagosDate) => { label: string; why: string } };
type LagosDate = { year: number; month: number; day: number; hijriMonth: number };

const gregorian = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", year: "numeric", month: "numeric", day: "numeric" });
const hijri = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { timeZone: "Africa/Lagos", month: "numeric" });
const lagosDate = (now: Date): LagosDate => {
  const get = (f: Intl.DateTimeFormat, type: string) => Number(f.formatToParts(now).find((p) => p.type === type)!.value);
  return { year: get(gregorian, "year"), month: get(gregorian, "month"), day: get(gregorian, "day"), hijriMonth: get(hijri, "month") };
};
/** From one month and day to another, across the new year if need be. 1215 is 15 December. */
const between = (from: number, to: number) => ({ month, day }: LagosDate) => {
  const at = month * 100 + day;
  return from <= to ? at >= from && at <= to : at >= from || at <= to;
};

const SEASONS: Season[] = [
  { id: "jamb", topics: ["exams"], on: between(105, 415), idea: () => ({ label: "A JAMB countdown planner, week by week until the exam", why: "JAMB usually holds around April" }) },
  { id: "waec", topics: ["exams", "teaching"], on: between(220, 430), idea: () => ({ label: "A WAEC last-month revision plan with a page for each subject", why: "WAEC usually starts around the end of April" }) },
  { id: "school", topics: ["teaching", "exams", "money"], on: between(801, 920), idea: () => ({ label: "A back-to-school planner and budget for parents", why: "A new school year starts in September" }) },
  { id: "valentine", topics: ["baking", "food", "fashion", "beauty", "design", "photo", "events", "marketing"], on: between(115, 213), idea: () => ({ label: "A Valentine’s sales planner for small vendors, with messages to send", why: "Valentine’s Day is coming up" }) },
  { id: "ramadan", topics: ["food", "baking"], on: ({ hijriMonth }) => hijriMonth === 8 || hijriMonth === 9, idea: ({ hijriMonth }) => ({ label: "A 30-day suhoor and iftar meal planner using market prices", why: hijriMonth === 9 ? "It’s Ramadan" : "Ramadan is about a month away or less" }) },
  { id: "sales", topics: ["marketing", "fashion", "beauty", "design", "business"], on: between(1015, 1125), idea: () => ({ label: "A Black Friday planner for small vendors: offers, posts and replies", why: "Black Friday is at the end of November" }) },
  { id: "december", topics: ["events", "fashion", "beauty", "photo", "food", "baking", "music", "travel"], on: between(1001, 1205), idea: () => ({ label: "A December bookings planner for vendors, with a deposit policy", why: "December is party season" }) },
  { id: "christmas", topics: ["food", "baking"], on: between(1115, 1222), idea: () => ({ label: "A Christmas cooking planner: menu, shopping list and timings", why: "Christmas is coming up" }) },
  { id: "new-year", topics: null, on: between(1215, 120), idea: ({ year, month }) => ({ label: `A ${month === 12 ? year + 1 : year} goals and habits planner for your buyers`, why: month === 12 ? "The new year is days away" : "It’s the start of a new year" }) },
];

/** For a store that doesn't say what it's about */
const STARTERS = [
  "A 30-day content planner for small businesses on WhatsApp and Instagram",
  "A budget workbook for people on a monthly salary",
  "Invoice, quote and receipt templates for freelancers",
  "A one-month family meal planner using market prices",
  "A guide to renting your first flat without getting scammed",
];

// ---------- Picking ----------
const short = (title: string, max = 40) => (title.length <= max ? title : `${title.slice(0, max - 1).replace(/\s+\S*$/, "")}…`);
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const SMALL = new Set("a an and at for from in it its my of on or the that to who with you your".split(" "));
const mainWords = (text: string) => plain(text).split(" ").filter((w) => !SMALL.has(w));
/** Nearly the same product: most of the shorter one's words are in the other */
const alike = (a: string, b: string) => {
  const [x, y] = [mainWords(a), mainWords(b)].sort((m, n) => m.length - n.length) as [string[], string[]];
  return x.length > 1 && x.filter((w) => y.includes(w)).length / x.length >= 0.7;
};
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const naira = (kobo: number) => `₦${(kobo / 100).toLocaleString("en-NG")}`;
/** The first sentence or so of a description, for telling the AI what a product is */
const about = (description: string | null) => {
  const first = (description ?? "").replace(/\s+/g, " ").trim().match(/^.{1,160}?(?:[.!?](?=\s|$)|$)/)?.[0] ?? (description ?? "").replace(/\s+/g, " ").trim().slice(0, 160).replace(/\s+\S*$/, "…");
  return first ? ` It's about: ${first}` : "";
};

/** Things that could go with a product they already sell */
const COMPANIONS = [
  { id: "workbook", taken: /workbook/i, label: (t: string) => `A workbook to go with “${t}”`, text: (t: string) => `A workbook to go with my “${t}”, so buyers can practise and fill in their own answers.` },
  { id: "planner", taken: /planner|timetable|calendar/i, label: (t: string) => `A 30-day plan for using “${t}”`, text: (t: string) => `A 30-day planner that helps people who bought my “${t}” use it a little every day.` },
  { id: "checklist", taken: /checklist/i, label: (t: string) => `A checklist to go with “${t}”`, text: (t: string) => `A checklist pack to go with my “${t}”, that buyers can print and tick off.` },
];

type Scored = Idea & { group: string; score: number };

export function pickIdeas({ store, products: all, chats, used }: IdeaFacts, now: Date, creator: string): Idea[] {
  const today = Math.floor((now.getTime() + 3_600_000) / DAY); // the day in Lagos
  const dice = (key: string) => createHash("sha256").update(`${creator}:${today}:${key}`).digest()[0]! / 256;
  const at = lagosDate(now);
  const found: Scored[] = [];
  const add = (group: string, score: number, idea: Omit<Idea, "text" | "chatId"> & { text?: string; chatId?: string }) =>
    found.push({ text: null, chatId: null, ...idea, group, score: score + dice(idea.id) * 10 });

  // Work they've started comes first
  const recent = chats.filter((c) => !c.productId && c.sections > 0 && now.getTime() - c.updatedAt.getTime() < 45 * DAY);
  const half = recent.find((c) => c.written < c.sections);
  const ready = recent.find((c) => c.written === c.sections);
  if (half) add("resume", 200, { id: `resume-${half.id}`, icon: "resume", label: `Finish “${short(half.title)}”`, why: `${half.written} of ${plural(half.sections, "section")} written`, chatId: half.id });
  if (ready) add("resume", 180, { id: `ready-${ready.id}`, icon: "store", label: `Put “${short(ready.title)}” in your store`, why: "It’s written, but it isn’t in your store yet", chatId: ready.id });

  const live = all.filter((p) => p.status === "published");
  const paid = live.filter((p) => p.price > 0);
  const files = paid.filter((p) => p.kind !== "service");
  const bySales = [...files].sort((a, b) => b.sales - a.sales || b.price - a.price);
  const best = bySales[0];

  if (best) {
    const title = short(best.title);
    const clear = best.sales > 1 && best.sales > (bySales[1]?.sales ?? 0) && files.length > 1;
    const why = clear ? `Your best seller: ${best.sales} sales in the last ${SALES_DAYS} days`
      : best.sales ? `${plural(best.sales, "sale")} in the last ${SALES_DAYS} days`
        : "It’s live in your store, so give its buyers something next";
    for (const c of COMPANIONS) {
      if (c.taken.test(best.title)) continue;
      add("companion", (best.sales ? 80 : 58) + Math.min(best.sales, 10), { id: `companion-${c.id}`, icon: "best", label: c.label(title), why, text: c.text(best.title) + about(best.description) });
    }
    if (!live.some((p) => p.price === 0)) {
      const taste = bySales[1] ?? best; // another product, so one name doesn't fill the page
      add("free", 62, { id: "free", icon: "free", label: `A free sample of “${short(taste.title)}”`, why: "You have nothing free in your store yet", text: `A short free guide that gives people a taste of my “${taste.title}” and mentions the full one at the end. Price it at ₦0.${about(taste.description)}` });
    }
    const highest = Math.max(...paid.map((p) => p.price));
    if (files.length > 1 && highest < 1_000_000) {
      const next = Math.ceil((highest * 2.5) / 50_000) * 50_000;
      add("step", 56, { id: "step", icon: "step", label: `A bigger pack for people who liked “${title}”`, why: `Your highest price is ${naira(highest)}, so there’s room for a fuller one`, text: `A complete pack for people who liked my “${best.title}”, with more examples, templates and practice pages. I'd like to sell it for about ${naira(next)}.${about(best.description)}` });
    }
  }

  // A draft they never finished. Imported ones have a file somewhere else.
  const draft = all.find((p) => p.status === "draft" && p.kind === "digital" && !p.files && !p.imported);
  if (draft) add("draft", 74, { id: "draft", icon: "write", label: `Write “${short(draft.title)}”`, why: "It’s a draft in your store with no file yet", text: `Write my product “${draft.title}”.${about(draft.description)}` });

  const service = live.find((p) => p.kind === "service");
  if (service) add("service", 70, { id: "service", icon: "service", label: `A do-it-yourself guide from your “${short(service.title)}” service`, why: "You do that one by hand. A guide sells without your time", text: `A guide for people who aren't ready to pay for my “${service.title}” service yet, showing them how to do the simple parts themselves.${about(service.description)}` });

  const topics = topicsOf({ store, products: all }).slice(0, 2);
  topics.forEach((topic, rank) => {
    const { ideas } = TOPICS[topic.key];
    ideas.forEach((idea, i) => add("topic", (rank ? 52 : 66) - ((i + today) % ideas.length) * 3, { id: `${topic.key}-${i}`, icon: "topic", label: idea, why: topic.why, text: idea }));
  });
  for (const season of SEASONS) {
    if (!season.on(at) || (season.topics && !topics.some((t) => season.topics!.includes(t.key)))) continue;
    const { label, why } = season.idea(at);
    add("season", season.topics ? 78 : 64, { id: season.id, icon: "season", label, why, text: label });
  }

  if (live.length) {
    const names = live.slice(0, 6).map((p) => `“${p.title}”`).join(", ");
    add("ask", 44, { id: "ask", icon: "ask", label: "What should I make next?", why: live.length === 1 ? "Starts from the product you sell now" : `Starts from the ${live.length} products you sell now`, text: `What should I make next? I already sell ${names}. Suggest something the same buyers would want.` });
  } else {
    add("ask", 90, { id: "ask", icon: "ask", label: "Help me find my first product", why: all.length ? "You have nothing on sale yet" : "You haven’t added a product yet", text: "I don't know what to sell yet. Ask me what I'm good at and what people come to me for, then help me choose." });
  }
  if (!topics.length) STARTERS.forEach((idea, i) => add("starter", 40 - ((i + today) % STARTERS.length) * 2, { id: `starter-${i}`, icon: "topic", label: idea, why: "Short, useful and quick to finish", text: idea }));

  // Not what they've already asked for, and nothing that's nearly a product they have
  const asked = used.map(plain);
  const have = [...all.map((p) => p.title), ...chats.map((c) => c.title)];
  const fresh = found.filter((i) => {
    if (i.chatId || i.id === "ask") return true;
    if (asked.some((text) => text.startsWith(plain(i.text!).slice(0, 60)))) return false;
    return !["topic", "season", "starter"].includes(i.group) || !have.some((title) => alike(title, i.label));
  });

  // Best first, three to a page, with no two on a page from the same rule while there's a choice
  fresh.sort((a, b) => b.score - a.score);
  const picked: Scored[] = [];
  while (fresh.length && picked.length < MAX_IDEAS) {
    const page = picked.slice(picked.length - (picked.length % PER_PAGE));
    const next = fresh.findIndex((i) => !page.some((p) => p.group === i.group));
    picked.push(...fresh.splice(Math.max(next, 0), 1));
  }
  return picked.map(({ group: _, score: __, ...idea }) => idea);
}

/** Reads what the rules need. Products taken down by an admin are left out. */
export async function ideasFor(creator: string, chats: IdeaFacts["chats"], now = new Date()) {
  const mine = eq(stores.ownerId, creator);
  const [[store], list, files, sales, first] = await Promise.all([
    db.select({ name: stores.name, bio: stores.bio }).from(stores).where(mine),
    db
      .select({ id: products.id, title: products.title, description: products.description, kind: products.kind, price: products.price, status: products.status, importId: products.importId })
      .from(products)
      .innerJoin(stores, eq(stores.id, products.storeId))
      .where(and(mine, inArray(products.status, ["draft", "published"]), isNull(products.blockedAt)))
      .orderBy(products.createdAt),
    db
      .select({ id: productFiles.productId, n: count() })
      .from(productFiles)
      .innerJoin(products, eq(products.id, productFiles.productId))
      .innerJoin(stores, eq(stores.id, products.storeId))
      .where(mine)
      .groupBy(productFiles.productId),
    // Gifts, refunds and customers brought over from elsewhere aren't sales
    db
      .select({ id: orders.productId, n: count() })
      .from(orders)
      .innerJoin(stores, eq(stores.id, orders.storeId))
      .where(and(mine, eq(orders.status, "paid"), gt(orders.amount, 0), isNull(orders.importId), gte(orders.paidAt, new Date(now.getTime() - SALES_DAYS * DAY))))
      .groupBy(orders.productId),
    db
      .selectDistinctOn([builderMessages.chatId], { text: builderMessages.text })
      .from(builderMessages)
      .innerJoin(builderChats, eq(builderChats.id, builderMessages.chatId))
      .where(and(eq(builderChats.userId, creator), eq(builderMessages.role, "user")))
      .orderBy(builderMessages.chatId, builderMessages.id),
  ]);
  const n = (rows: { id: string; n: number }[], id: string) => rows.find((r) => r.id === id)?.n ?? 0;
  return pickIdeas({
    store: store ?? null,
    products: list.map(({ id, importId, ...p }) => ({ ...p, imported: importId !== null, files: n(files, id), sales: n(sales, id) })),
    chats, used: first.map((m) => m.text ?? ""),
  }, now, creator);
}
