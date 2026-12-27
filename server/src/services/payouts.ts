// The creator's bank account. Paystack keeps the account number; we keep its last four digits,
// the name on it, and the Paystack subaccount that sales are paid into.
import { and, count, eq, gt } from "drizzle-orm";
import { db } from "../db/index.js";
import { bankLookups, payoutAccounts, type Store } from "../db/schema.js";
import { env } from "../env.js";
import { escapeHtml, sendEmail } from "../lib/email.js";
import { HttpError } from "../lib/errors.js";
import { takeTurns } from "../lib/limit.js";
import { listBanks, paystackMode, resolveAccount, saveSubaccount } from "../lib/paystack.js";

const MAX_LOOKUPS_PER_DAY = 10;

/** Accounts added with a test key don't exist on the live one, so each mode has its own. */
export async function payoutAccount(storeId: string) {
  const [row] = await db.select().from(payoutAccounts).where(and(eq(payoutAccounts.storeId, storeId), eq(payoutAccounts.mode, paystackMode)));
  return row ?? null;
}

export async function payoutView(storeId: string) {
  const a = await payoutAccount(storeId);
  return a && { bankCode: a.bankCode, bankName: a.bankName, accountLast4: a.accountLast4, accountName: a.accountName, updatedAt: a.updatedAt };
}

/** Looks up the name on an account. Limited per store, so it can't be used to look up strangers. */
export async function lookupAccount(store: Store, bankCode: string, accountNumber: string) {
  if (store.heldAt) throw new HttpError(403, "Your store is on hold, so your bank account can't be changed.", "store_held");
  const bank = (await listBanks()).find((b) => b.code === bankCode);
  if (!bank) throw new HttpError(400, "Choose your bank from the list", "unknown_bank");
  await db.transaction(async (tx) => {
    await takeTurns(tx, `bank-lookup:${store.id}`);
    const [row] = await tx
      .select({ n: count() })
      .from(bankLookups)
      .where(and(eq(bankLookups.storeId, store.id), gt(bankLookups.createdAt, new Date(Date.now() - 86_400_000))));
    if ((row?.n ?? 0) >= MAX_LOOKUPS_PER_DAY) throw new HttpError(429, "You've checked a lot of accounts today. Please try again tomorrow, or open a support ticket.", "too_many_lookups");
    await tx.insert(bankLookups).values({ storeId: store.id });
  });
  return { bank, accountName: await resolveAccount(bankCode, accountNumber) };
}

export async function savePayoutAccount(store: Store, owner: { id: string; email: string }, input: { bankCode: string; accountNumber: string; accountName: string }) {
  // Looked up again: the name shown to the creator must be the one on the account being saved
  const { bank, accountName } = await lookupAccount(store, input.bankCode, input.accountNumber);
  if (accountName !== input.accountName) throw new HttpError(409, "The account details changed. Check the name again.", "name_changed");
  const existing = await payoutAccount(store.id);
  const code = await saveSubaccount({
    code: existing?.subaccountCode ?? null,
    businessName: store.name, bankCode: bank.code, accountNumber: input.accountNumber, email: owner.email,
  });
  const values = { subaccountCode: code, bankCode: bank.code, bankName: bank.name, accountLast4: input.accountNumber.slice(-4), accountName };
  await db
    .insert(payoutAccounts)
    .values({ storeId: store.id, mode: paystackMode, ...values })
    .onConflictDoUpdate({ target: [payoutAccounts.storeId, payoutAccounts.mode], set: { ...values, updatedAt: new Date() } });

  // Someone who got into the account could point the money elsewhere, so the owner always hears about it
  const text = `${existing ? "The bank account for" : "A bank account was added to"} ${store.name}${existing ? " was changed" : ""}: ${bank.name}, account ending ${values.accountLast4} (${accountName}).\n\nYour sales on ${env.brandName} will be paid there. If this wasn't you, email ${env.supportEmail} straight away.`;
  await sendEmail({
    to: owner.email,
    subject: existing ? "Your payout bank account was changed" : "Your payout bank account was added",
    text,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5">${escapeHtml(text).replace(/\n\n/g, "<br><br>")}</div>`,
  });
  return payoutView(store.id);
}
