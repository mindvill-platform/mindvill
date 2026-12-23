import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { adminDate, adminFetch, type LedgerAccount, type LedgerData } from "@/lib/admin";
import { formatAmount } from "@/lib/money";
import { brand } from "@/lib/brand";
import { Badge, Card, Empty, PageTitle, Skeleton } from "../parts";

export const metadata: Metadata = { title: "Ledger" };

// What each account means, and which way it normally leans (debit + / credit −)
const ACCOUNTS: Record<LedgerAccount, { label: string; help: string; credit: boolean }> = {
  provider_clearing: { label: "Collected through providers", help: "Money customers paid, less provider fees", credit: false },
  creator_awaiting: { label: "Creator earnings awaiting settlement", help: "On its way to creators' banks", credit: true },
  creator_settled: { label: "Creator earnings settled", help: "Reached creators' banks", credit: true },
  creator_recoverable: { label: "Owed back by creators", help: "Refunds after settlement", credit: false },
  platform_fee_revenue: { label: "Platform fee revenue", help: "Mindvill's fees, before waivers", credit: true },
  provider_fee_expense: { label: "Provider fees Mindvill covers", help: "On launch promotions and refunded sales", credit: false },
  fee_waiver_expense: { label: "Fees waived (promotions)", help: "A platform cost", credit: false },
  refunds_chargebacks: { label: "Refunds and chargebacks", help: "Returned to customers", credit: true },
  referral_payable: { label: "Referral commission payable", help: "Once referrals exist", credit: true },
};
const KIND: Record<LedgerData["journal"][number]["kind"], string> = {
  sale: "Sale", settlement: "Settled to bank", refund: "Refund", chargeback: "Chargeback", reversal: "Correction", adjustment: "Adjustment",
};

export default function LedgerPage({ searchParams }: PageProps<"/admin/ledger">) {
  return (
    <>
      <PageTitle sub="Double-entry and append-only. Every money event posts entries that sum to zero; mistakes are corrected with a reversal, never edited.">
        Ledger
      </PageTitle>
      <Suspense fallback={<Skeleton h="h-96" />}>
        <Ledger searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Ledger({ searchParams }: Pick<PageProps<"/admin/ledger">, "searchParams">) {
  await getCurrentUser();
  const { store, before } = await searchParams;
  const qs = new URLSearchParams();
  if (typeof store === "string") qs.set("store", store);
  if (typeof before === "string") qs.set("before", before);
  const data = await adminFetch<LedgerData>(`/ledger?${qs}`);
  const storeName = typeof store === "string" ? data.journal[0]?.storeName : null;
  const last = data.journal.at(-1);

  return (
    <div className="space-y-8">
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand p-5">
          <h2 className="font-display text-xl font-medium">Balances</h2>
          {data.total === 0 ? <Badge tone="good">Balanced · {data.transactions} transactions</Badge> : <Badge tone="danger">Off by {formatAmount(data.total)}</Badge>}
        </div>
        <table className="w-full text-left text-sm">
          <tbody className="divide-y divide-sand">
            {data.accounts.map((a) => {
              const meta = ACCOUNTS[a.account];
              const shown = meta.credit ? -a.balance : a.balance;
              return (
                <tr key={a.account}>
                  <td className="p-3 sm:px-5">
                    <p className="font-medium">{meta.label}</p>
                    <p className="text-xs text-dust">{meta.help}</p>
                  </td>
                  <td className="tabular p-3 text-right font-medium sm:px-5">{formatAmount(shown)}</td>
                  <td className="hidden p-3 text-right text-xs text-dust sm:table-cell sm:px-5">{a.entries} entries</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <section>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-medium">{storeName ? `Transactions: ${storeName}` : "Recent transactions"}</h2>
          {typeof store === "string" && <Link href="/admin/ledger" className="text-sm font-semibold text-accent">All stores</Link>}
        </div>
        {data.journal.length === 0 ? (
          <Empty>No ledger transactions yet. They start with checkout: gifts, transfers the seller recorded and imported customers don&apos;t post to the ledger, because no money moved through {brand.name}.</Empty>
        ) : (
          <ul className="space-y-3">
            {data.journal.map((t) => (
              <li key={t.id} data-testid="ledger-tx" className="rounded-[1.25rem] border border-sand bg-paper p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold">
                    {KIND[t.kind]}
                    {t.storeName && (
                      <>
                        {" · "}
                        <Link href={`/admin/stores/${t.storeId}`} className="text-accent hover:text-accent-dark">{t.storeName}</Link>
                      </>
                    )}
                  </p>
                  <p className="text-xs text-dust">{adminDate.format(new Date(t.occurredAt))}{t.reference ? ` · ${t.reference}` : ""}</p>
                </div>
                {t.kind !== "sale" && t.kind !== "settlement" && <p className="mt-1 text-sm text-dust">{t.memo}</p>}
                <table className="mt-2 w-full text-xs">
                  <thead className="text-dust">
                    <tr><th className="py-0.5 text-left font-normal">Account</th><th className="py-0.5 text-right font-normal">Debit</th><th className="py-0.5 text-right font-normal">Credit</th></tr>
                  </thead>
                  <tbody>
                    {t.entries.map((e, i) => (
                      <tr key={i}>
                        <td className="py-0.5 pr-2">{ACCOUNTS[e.account].label}</td>
                        <td className="tabular w-28 py-0.5 text-right">{e.amount > 0 ? formatAmount(e.amount) : ""}</td>
                        <td className="tabular w-28 py-0.5 text-right">{e.amount < 0 ? formatAmount(-e.amount) : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </li>
            ))}
          </ul>
        )}
        {data.journal.length === 50 && last && (
          <Link
            href={`/admin/ledger?${new URLSearchParams({ ...(typeof store === "string" ? { store } : {}), before: last.createdAt })}`}
            className="mt-4 inline-flex text-sm font-semibold text-accent"
          >
            Older transactions →
          </Link>
        )}
      </section>
    </div>
  );
}
