"use client";

import { useState, useTransition } from "react";
import type { PayoutAccount } from "@/lib/api";
import { lookupBankAction, saveBankAction } from "./actions";

const control = "h-11 w-full rounded-xl border border-sand bg-white px-3 text-base focus:outline-2 focus:outline-accent sm:text-sm";
const button = "inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-semibold disabled:opacity-50";

/** Two steps, so money never goes to a mistyped number: look up the name on the account, then save it. */
export function BankForm({ banks, account }: { banks: { code: string; name: string }[]; account: PayoutAccount | null }) {
  const [editing, setEditing] = useState(false);
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const ready = bankCode !== "" && /^\d{10}$/.test(accountNumber);

  function change(set: () => void) {
    set();
    setName(null);
    setError(null);
  }
  const close = () => change(() => { setEditing(false); setBankCode(""); setAccountNumber(""); });

  function submit() {
    setError(null);
    start(async () => {
      if (name === null) {
        const r = await lookupBankAction({ bankCode, accountNumber });
        if (r.accountName) setName(r.accountName);
        else setError(r.error ?? "We couldn't find that account");
        return;
      }
      const r = await saveBankAction({ bankCode, accountNumber, accountName: name });
      if (r.error) return setError(r.error);
      close();
      setSaved(true);
    });
  }

  if (account && !editing) {
    return (
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">{account.accountName}</p>
          <p className="text-sm text-dust">{account.bankName}, account ending {account.accountLast4}. Your sales are paid here.</p>
          {saved && <p role="status" className="mt-1 text-sm font-semibold text-forest">Saved. We&apos;ve emailed you about it too.</p>}
        </div>
        <button type="button" onClick={() => { setSaved(false); setEditing(true); }} className={`${button} bg-sand/60 hover:bg-sand`}>Change</button>
      </div>
    );
  }
  return (
    <form className="mt-3 space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <p className="max-w-xl text-sm text-dust">
        {account ? "New sales will be paid into the new account." : "Customers can pay for your products once you add it. Your share of each sale goes straight there."}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 text-sm">
          <span className="font-semibold">Bank</span>
          <select required value={bankCode} disabled={pending} onChange={(e) => change(() => setBankCode(e.target.value))} className={control}>
            <option value="">Choose your bank</option>
            {banks.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
          </select>
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-semibold">Account number</span>
          <input required inputMode="numeric" autoComplete="off" maxLength={10} placeholder="10 digits" value={accountNumber} disabled={pending}
            onChange={(e) => change(() => setAccountNumber(e.target.value.replace(/\D/g, "")))} className={control} />
        </label>
      </div>
      {banks.length === 0 && <p role="alert" className="text-sm text-clay">We couldn&apos;t load the list of banks. Refresh the page to try again.</p>}
      {name !== null && (
        <p role="status" className="rounded-xl bg-forest/5 p-3 text-sm">
          Name on the account: <strong className="font-semibold text-forest">{name}</strong>. Is this you or your business?
        </p>
      )}
      {error && <p role="alert" className="rounded-xl bg-clay/10 p-3 text-sm text-clay">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={!ready || pending} className={`${button} bg-forest text-cream hover:bg-forest-soft`}>
          {pending ? "One moment…" : name === null ? "Check account" : "Yes, save this account"}
        </button>
        {account && <button type="button" disabled={pending} onClick={close} className={`${button} bg-sand/60 hover:bg-sand`}>Cancel</button>}
      </div>
    </form>
  );
}
