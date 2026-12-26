// The creator's earnings (Addendum A §4): a ledger view of what each sale earned and where its
// money is. There is no balance to withdraw: money goes from the payment provider to the bank.
import { Router } from "express";
import { z } from "zod";
import { requireAuth, getAuth } from "../middleware/auth.js";
import { HttpError } from "../lib/errors.js";
import { lagosDayStart } from "../lib/dates.js";
import { getStoreByOwner } from "../services/stores.js";
import { feeTerms, quoteFor } from "../services/fees.js";
import { ipHash, userAgent } from "../lib/legal.js";
import { listBanks, paystackReady } from "../lib/paystack.js";
import { requireCurrentTerms } from "../services/legal.js";
import { lookupAccount, payoutView, savePayoutAccount } from "../services/payouts.js";
import { getOrCreateProfile } from "../services/profiles.js";
import { INSIGHT_RANGES, INSIGHT_SOURCES, storeInsights } from "../services/insights.js";
import { storeSales, storeStatement, storeTotals } from "../services/ledger.js";

export const walletRouter = Router();
walletRouter.use(requireAuth, (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

async function myStore(userId: string) {
  const store = await getStoreByOwner(userId);
  if (!store) throw new HttpError(409, "Create your store first", "no_store");
  return store;
}

walletRouter.get("/", async (req, res) => {
  const store = await myStore(getAuth(req).id);
  const [totals, sales, terms] = await Promise.all([storeTotals(store.id), storeSales(store.id), feeTerms(store)]);
  res.json({ totals, sales, terms, storeHeld: store.heldAt !== null, holdReason: store.holdReason });
});

// GET /wallet/totals: just the figures, for the dashboard home
walletRouter.get("/totals", async (req, res) => {
  res.json({ totals: await storeTotals((await myStore(getAuth(req).id)).id) });
});

const insightQuery = z.object({ range: z.enum(INSIGHT_RANGES).default("30d"), source: z.enum(INSIGHT_SOURCES).default("all") });

// GET /wallet/insights?range=30d&source=all: the sales chart and what's around it on the dashboard home
walletRouter.get("/insights", async (req, res) => {
  const { range, source } = insightQuery.parse(req.query);
  res.json({ insights: await storeInsights((await myStore(getAuth(req).id)).id, range, source) });
});

// GET /wallet/terms: fee settings, who pays and any waiver, for the product editor's "you'll get"
walletRouter.get("/terms", async (req, res) => {
  res.json({ terms: await feeTerms(await myStore(getAuth(req).id)) });
});

// ---------- Bank account ----------
// GET /wallet/bank → { open, account }: open is false until payments are switched on
walletRouter.get("/bank", async (req, res) => {
  const store = await myStore(getAuth(req).id);
  res.json({ open: paystackReady, account: paystackReady ? await payoutView(store.id) : null });
});

walletRouter.get("/banks", async (_req, res) => {
  res.json({ banks: await listBanks() });
});

const bankDetails = z.object({
  bankCode: z.string("Choose your bank").trim().min(1, "Choose your bank").max(20),
  accountNumber: z.string("Enter your account number").trim().regex(/^\d{10}$/, "Enter the 10-digit account number"),
});

// POST /wallet/bank/lookup → the name on the account, for the creator to check before saving
walletRouter.post("/bank/lookup", async (req, res) => {
  const body = bankDetails.parse(req.body ?? {});
  const { accountName, bank } = await lookupAccount(await myStore(getAuth(req).id), body.bankCode, body.accountNumber);
  res.json({ accountName, bankName: bank.name });
});

walletRouter.put("/bank", async (req, res) => {
  const auth = getAuth(req);
  const body = bankDetails.extend({ accountName: z.string().min(1).max(200) }).parse(req.body ?? {});
  const store = await myStore(auth.id);
  await requireCurrentTerms(auth, { ipHash: ipHash(req), userAgent: userAgent(req) });
  const profile = await getOrCreateProfile(auth);
  res.json({ account: await savePayoutAccount(store, { id: profile.id, email: profile.email }, body) });
});

// GET /wallet/quote?price=250000: what a sale at this price (kobo) is worth to the creator
walletRouter.get("/quote", async (req, res) => {
  const { price } = z.object({ price: z.coerce.number().int().min(0).max(1_000_000_000) }).parse(req.query);
  res.json({ quote: await quoteFor(await myStore(getAuth(req).id), price) });
});

/** from and to are Lagos calendar days, both included. At most a year and a bit. */
export const statementRange = z
  .object({ from: z.string(), to: z.string() })
  .transform((v, ctx) => {
    const from = lagosDayStart(v.from);
    const toStart = lagosDayStart(v.to);
    if (!from || !toStart) {
      ctx.addIssue({ code: "custom", message: "Use dates like 2026-03-05", path: [from ? "to" : "from"] });
      return z.NEVER;
    }
    const to = new Date(toStart.getTime() + 86_400_000);
    if (to <= from) {
      ctx.addIssue({ code: "custom", message: "The end date is before the start date", path: ["to"] });
      return z.NEVER;
    }
    if (to.getTime() - from.getTime() > 367 * 86_400_000) {
      ctx.addIssue({ code: "custom", message: "Choose a year or less at a time", path: ["to"] });
      return z.NEVER;
    }
    return { from, to, label: `${v.from}_to_${v.to}` };
  });

// GET /wallet/statement?from=2026-01-01&to=2026-01-31 → { csv, fileName, rows }
walletRouter.get("/statement", async (req, res) => {
  const store = await myStore(getAuth(req).id);
  const range = statementRange.parse(req.query);
  const statement = await storeStatement(store.id, range.from, range.to);
  res.json({ ...statement, fileName: `mindvill-statement-${store.slug}-${range.label}.csv` });
});
