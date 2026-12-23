// Paystack's API: the only file that talks to Paystack. Amounts are in kobo, like everywhere else.
//
// How a sale is split: each creator has a Paystack "subaccount" pointing at their bank. A payment
// names that subaccount, the exact platform fee that stays with Mindvill (transaction_charge), and
// bearer "subaccount", so Paystack's own fee comes from the creator's share. Mindvill never holds
// the creator's money.
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../env.js";
import { HttpError } from "./errors.js";

export type PaystackMode = "test" | "live";
export const paystackMode: PaystackMode = env.paystackSecretKey?.startsWith("sk_test_") ? "test" : "live";

/** Recorded on every payment, so test ones are never mistaken for money. */
export const paystackProvider = paystackMode === "test" ? "paystack-test" : "paystack";

/**
 * Whether paid checkout is open. A test key on the live site keeps it closed: anyone could
 * "buy" with Paystack's public test cards and download for free.
 */
export const paystackReady = Boolean(env.paystackSecretKey) && !(paystackMode === "test" && env.isProduction);

class PaystackError extends Error {
  constructor(readonly status: number, readonly path: string, message: string) {
    super(`Paystack ${path} answered ${status}: ${message}`);
  }
}

async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  if (!paystackReady) throw new HttpError(503, "Payments aren't open yet", "payments_closed");
  let res: Response;
  try {
    res = await fetch(`${env.paystackUrl}${path}`, {
      method: init.method ?? "GET",
      headers: { Authorization: `Bearer ${env.paystackSecretKey}`, "Content-Type": "application/json" },
      ...(init.body ? { body: JSON.stringify(init.body) } : {}),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error(`[paystack] Couldn't reach ${path}:`, error);
    throw new HttpError(503, "We couldn't reach the payment provider. Please try again.", "provider_unreachable");
  }
  const body = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !body?.status) throw new PaystackError(res.status, path.split("?")[0]!, body?.message ?? "no message");
  return body.data as T;
}

/** Turns a Paystack refusal into a message for the person, keeping the details in the server log. */
async function orSay<T>(work: Promise<T>, message: string, code: string): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (!(error instanceof PaystackError)) throw error;
    console.error(`[paystack] ${error.message}`);
    // 4xx about what was sent is the person's to fix; a bad key or Paystack trouble is ours
    const theirs = error.status === 400 || error.status === 404 || error.status === 422;
    throw new HttpError(theirs ? 400 : 502, theirs ? message : "The payment provider had a problem. Please try again.", theirs ? code : "provider_error");
  }
}

// ---------- Banks ----------

export type Bank = { code: string; name: string };
let bankCache: { at: number; banks: Bank[] } | null = null;

export async function listBanks(): Promise<Bank[]> {
  if (bankCache && Date.now() - bankCache.at < 3_600_000) return bankCache.banks;
  const rows = await orSay(
    call<{ code: string; name: string; active?: boolean; is_deleted?: boolean | null }[]>("/bank?country=nigeria&currency=NGN"),
    "We couldn't load the list of banks", "banks_failed",
  );
  const seen = new Set<string>();
  const banks = rows
    .filter((b) => b.active !== false && !b.is_deleted && !seen.has(b.code) && seen.add(b.code))
    .map((b) => ({ code: b.code, name: b.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  bankCache = { at: Date.now(), banks };
  return banks;
}

/** The name the bank has on this account. */
export async function resolveAccount(bankCode: string, accountNumber: string): Promise<string> {
  const data = await orSay(
    call<{ account_name: string }>(`/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`),
    "We couldn't find that account. Check the number and the bank.", "account_not_found",
  );
  return data.account_name;
}

/** Creates the creator's subaccount, or points the existing one at a new bank account. */
export async function saveSubaccount(input: { code: string | null; businessName: string; bankCode: string; accountNumber: string; email: string }) {
  const body = {
    business_name: input.businessName,
    settlement_bank: input.bankCode,
    account_number: input.accountNumber,
    primary_contact_email: input.email,
    // Never relied on: every sale sends the exact platform fee as transaction_charge
    percentage_charge: 0,
  };
  const data = await orSay(
    call<{ subaccount_code: string }>(input.code ? `/subaccount/${encodeURIComponent(input.code)}` : "/subaccount", { method: input.code ? "PUT" : "POST", body }),
    "The payment provider didn't accept that bank account. Check the details and try again.", "bank_refused",
  );
  return input.code ?? data.subaccount_code;
}

// ---------- Payments ----------

/** Without a split, the whole payment is Mindvill's own (the Pro plan). */
export async function startPayment(p: { email: string; amount: number; reference: string; callbackUrl: string; split?: { subaccount: string; platformFee: number } }) {
  const data = await orSay(
    call<{ authorization_url: string }>("/transaction/initialize", {
      method: "POST",
      body: {
        email: p.email,
        amount: p.amount,
        currency: "NGN",
        reference: p.reference,
        callback_url: p.callbackUrl,
        ...(p.split ? { subaccount: p.split.subaccount, transaction_charge: p.split.platformFee, bearer: "subaccount" } : {}),
      },
    }),
    "The payment couldn't be started. Please try again, or contact the seller.", "payment_not_started",
  );
  return data.authorization_url;
}

export type PaystackTransaction = {
  id: number;
  status: string; // success, failed, abandoned, ongoing, pending, processing, queued, reversed
  reference: string;
  amount: number;
  fees: number | null;
  currency: string;
  paid_at: string | null;
  fees_split?: { paystack?: number; integration?: number; subaccount?: number } | null;
};

/** What Paystack itself says about a payment: the only thing that marks an order paid or refunded. */
export async function verifyPayment(reference: string): Promise<PaystackTransaction | null> {
  try {
    return await call<PaystackTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`);
  } catch (error) {
    // Paystack answers 400 or 404 for a reference it doesn't know
    if (error instanceof PaystackError && (error.status === 400 || error.status === 404)) return null;
    if (error instanceof PaystackError) {
      console.error(`[paystack] ${error.message}`);
      throw new HttpError(502, "The payment provider had a problem. Please try again.", "provider_error");
    }
    throw error;
  }
}

/** Kobo actually refunded on a payment. */
export async function refundedAmount(transactionId: number): Promise<number> {
  const rows = await orSay(
    call<{ transaction: number | { id: number }; amount: number | string; status: string }[]>(`/refund?transaction=${transactionId}`),
    "We couldn't check the refund", "refund_check_failed",
  );
  return rows
    .filter((r) => (typeof r.transaction === "object" ? r.transaction?.id : r.transaction) === transactionId && r.status === "processed")
    .reduce((t, r) => t + Number(r.amount), 0);
}

// ---------- Webhook signatures ----------

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
const hmac = (key: string, data: Buffer | string) => createHmac("sha512", key).update(data).digest("hex");

/**
 * Whether Paystack sent this body. Two schemes: Paystack-Signature ("t=<seconds>,v1=<key id>:<hex>",
 * over "<t>.<body>" with the webhook signing secret), used once PAYSTACK_WEBHOOK_SECRET is set, and
 * the older X-Paystack-Signature (the body, with the secret key).
 */
export function validSignature(raw: Buffer, headers: { current?: string | undefined; legacy?: string | undefined }, now = Date.now()): boolean {
  if (env.paystackWebhookSecret) {
    const parts = (headers.current ?? "").split(",").map((p) => p.trim());
    const t = parts.find((p) => p.startsWith("t="))?.slice(2) ?? "";
    if (!/^\d+$/.test(t) || Math.abs(now / 1000 - Number(t)) > 300) return false;
    const expected = hmac(env.paystackWebhookSecret, Buffer.concat([Buffer.from(`${t}.`), raw]));
    return parts.filter((p) => p.startsWith("v1=")).some((p) => same(p.slice(p.lastIndexOf(":") + 1), expected));
  }
  return Boolean(env.paystackSecretKey && headers.legacy) && same(headers.legacy!, hmac(env.paystackSecretKey!, raw));
}
