import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { WalletIcon } from "@/components/dashboard/icons";
import { Amount, HideAmountsToggle } from "@/components/dashboard/amounts";
import { describeFee } from "@/lib/fee-text";
import { apiFetch, ApiError, type EarningSale, type SettlementState, type Wallet } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { brand } from "@/lib/brand";
import { formatAmount } from "@/lib/money";
import { getPayoutAccount } from "@/lib/data";
import { BankForm } from "./bank-form";
import { StatementForm } from "./statement-form";

export const metadata: Metadata = { title: "Earnings" };

const STATUS: Record<SettlementState, { label: string; className: string }> = {
  awaiting_settlement: { label: "Awaiting settlement", className: "bg-accent/10 text-accent" },
  settled: { label: "Settled to bank", className: "bg-forest/10 text-forest" },
  refunded: { label: "Refunded", className: "bg-sand text-ink" },
  on_hold: { label: "On hold", className: "bg-clay/10 text-clay" },
  failed: { label: "Failed", className: "bg-clay/10 text-clay" },
  disputed: { label: "Disputed", className: "bg-clay/10 text-clay" },
};

const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "short" });
const dayTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function EarningsPage({ searchParams }: PageProps<"/dashboard/payouts">) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-[2.4rem] font-medium leading-none tracking-tight sm:text-5xl">Earnings</h1>
        <HideAmountsToggle />
      </div>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[1.75rem] bg-sand/60" />}>
        <Earnings searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Earnings({ searchParams }: Pick<PageProps<"/dashboard/payouts">, "searchParams">) {
  await getCurrentUser();
  let wallet: Wallet;
  try {
    wallet = await apiFetch<Wallet>("/wallet");
  } catch (error) {
    if (error instanceof ApiError && error.code === "no_store") {
      return (
        <p className="rounded-[1.5rem] border border-dashed border-sand p-8 text-center text-dust">
          <Link href="/dashboard/store/new" className="font-semibold text-accent">Create your store</Link> to start earning.
        </p>
      );
    }
    throw error;
  }
  const { totals, sales, terms } = wallet;
  const payout = await getPayoutAccount();
  let banks: { code: string; name: string }[] = [];
  if (payout?.open) {
    banks = await apiFetch<{ banks: typeof banks }>("/wallet/banks").then((r) => r.banks, () => []);
  }
  const { error } = await searchParams;

  return (
    <>
      <section className="relative overflow-hidden rounded-[1.75rem] bg-forest p-6 text-cream sm:p-9">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-accent-light">Awaiting settlement</p>
        <p className="font-display mt-3 text-5xl font-medium leading-none sm:text-6xl">
          <Amount kobo={totals.awaitingSettlement} zero="₦0.00" />
        </p>
        <p className="mt-4 max-w-lg text-sm text-cream/75">
          {brand.name} never holds your money. When a customer pays, the payment provider sends your share straight to your bank
          account. There&apos;s nothing to withdraw: this is what&apos;s on its way.
        </p>
        <WalletIcon aria-hidden="true" width={180} height={180} strokeWidth={0.6} className="pointer-events-none absolute -bottom-8 -right-6 text-cream/10" />
      </section>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total earned", kobo: totals.earned, help: "What your sales earned you, after fees" },
          { label: "Settled to bank", kobo: totals.settled, help: "Already in your account" },
          { label: "Refunded", kobo: totals.refunded, help: "Given back to customers" },
          { label: "Owed back", kobo: totals.owedBack, help: "Refunds after the money reached your bank" },
        ].map((t) => (
          <div key={t.label} className="rounded-[1.25rem] border border-sand bg-paper p-4">
            <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-dust">{t.label}</dt>
            <dd className="font-display mt-1.5 text-2xl font-medium">
              <Amount kobo={t.kobo} />
            </dd>
            <dd className="mt-1 text-xs text-dust">{t.help}</dd>
          </div>
        ))}
      </dl>
      {totals.owedBack > 0 && (
        <p role="note" className="rounded-2xl bg-clay/10 p-4 text-sm text-clay">
          A refund came after the money had settled to your bank, so {formatAmount(totals.owedBack)} is owed back. It will be taken from
          future sales where the payment provider allows it. Questions? <Link href="/dashboard/support/new?topic=payout" className="font-semibold underline">Open a ticket</Link>.
        </p>
      )}

      <section id="bank" className="scroll-mt-6 rounded-[1.75rem] border border-sand bg-paper p-5 sm:p-6">
        <h2 className="font-display text-2xl font-medium">Your bank account</h2>
        {!payout ? (
          <p className="mt-2 text-sm text-dust">We couldn&apos;t load your bank account. Refresh the page to try again.</p>
        ) : !payout.open ? (
          <p className="mt-2 text-sm text-dust">Online payments open soon. You&apos;ll add the account your sales are paid into here.</p>
        ) : (
          <BankForm banks={banks} account={payout.account} />
        )}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-[1.75rem] border border-sand bg-paper p-5 sm:p-6">
          <h2 className="font-display text-2xl font-medium">Your fees</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              Platform fee: <strong className="font-semibold">{describeFee(terms)}</strong>, paid by{" "}
              {terms.feePayer === "customer" ? "your customer, on top of the price" : "you, from the price"}.{" "}
              <Link href="/dashboard/store" className="font-semibold text-accent">Change</Link>
            </li>
            <li>
              Payment processing: <strong className="font-semibold">usually {describeFee({ config: terms.processing })}</strong>. The payment
              provider takes it from your share. Each sale shows the exact amount.
            </li>
            {terms.waiver?.active && (
              <li className="rounded-xl bg-forest/5 p-3 text-forest">
                Launch promotion: no platform fee
                {terms.waiver.until ? ` until ${day.format(new Date(terms.waiver.until))}` : ""}
                {terms.waiver.limit !== null ? ` on your first ${formatAmount(terms.waiver.limit)} of sales (${formatAmount(terms.waiver.used)} so far)` : ""}.
              </li>
            )}
          </ul>
        </div>
        <div className="rounded-[1.75rem] border border-sand bg-paper p-5 sm:p-6">
          <h2 className="font-display text-2xl font-medium">Statement</h2>
          <p className="mt-1 text-sm text-dust">Every sale, settlement and refund in a date range, as a spreadsheet (CSV).</p>
          <StatementForm error={typeof error === "string" ? error : undefined} />
        </div>
      </section>

      <section>
        <h2 className="font-display mb-3 text-2xl font-medium">Sales through checkout</h2>
        {sales.length === 0 ? (
          <div className="rounded-[1.5rem] border border-dashed border-sand p-6 text-sm text-dust sm:p-8">
            <p className="font-semibold text-ink">No checkout sales yet.</p>
            <p className="mt-1">
              When customers pay through {brand.name}, each sale shows here with the fee, what you get and when it reaches your bank.
              Buyers you added yourself (bank transfers, gifts) and imported customers didn&apos;t pay through {brand.name}, so
              they&apos;re only on the <Link href="/dashboard/sales" className="font-semibold text-accent">Sales page</Link>.
            </p>
          </div>
        ) : (
          <SalesList sales={sales} />
        )}
      </section>
    </>
  );
}

function StatusPill({ sale }: { sale: EarningSale }) {
  const s = STATUS[sale.status];
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.className}`}>{s.label}</span>;
}

function When({ sale }: { sale: EarningSale }) {
  if (sale.status === "settled" && sale.settledAt) return <>Settled {dayTime.format(new Date(sale.settledAt))}</>;
  if (sale.status === "refunded" && sale.refundedAt) return <>Refunded {day.format(new Date(sale.refundedAt))}</>;
  if (sale.status === "on_hold") return <>{sale.holdReason ?? "On hold"}</>;
  if (sale.status === "awaiting_settlement" && sale.expectedSettlementAt) return <>Expected {dayTime.format(new Date(sale.expectedSettlementAt))}</>;
  return null;
}

function SalesList({ sales }: { sales: EarningSale[] }) {
  return (
    <>
      {/* Phone: cards */}
      <ul className="space-y-3 md:hidden">
        {sales.map((s) => (
          <li key={s.id} className="rounded-[1.25rem] border border-sand bg-paper p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{s.productTitle}</p>
                <p className="truncate text-xs text-dust">{s.buyerEmail}{s.paidAt ? ` · ${day.format(new Date(s.paidAt))}` : ""}</p>
              </div>
              <StatusPill sale={s} />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div><dt className="text-xs text-dust">Paid</dt><dd><Amount kobo={s.gross} /></dd></div>
              <div><dt className="text-xs text-dust">Platform fee</dt><dd>{s.feeWaived ? "Waived" : <Amount kobo={s.platformFee ?? 0} />}</dd></div>
              <div><dt className="text-xs text-dust">Processing fee</dt><dd><Amount kobo={s.processingFee} /></dd></div>
              <div><dt className="text-xs text-dust">You get</dt><dd className="font-semibold"><Amount kobo={s.creatorNet ?? 0} /></dd></div>
            </dl>
            <p className="mt-2 text-xs text-dust"><When sale={s} /></p>
          </li>
        ))}
      </ul>
      {/* Laptop: table */}
      <div className="hidden overflow-hidden rounded-[1.5rem] border border-sand bg-paper md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-cream text-xs uppercase tracking-wider text-dust">
            <tr>
              <th className="p-3">Sale</th>
              <th className="p-3 text-right">Customer paid</th>
              <th className="p-3 text-right">Platform fee</th>
              <th className="p-3 text-right">Processing fee</th>
              <th className="p-3 text-right">You get</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand">
            {sales.map((s) => (
              <tr key={s.id}>
                <td className="max-w-[18rem] p-3">
                  <p className="truncate font-medium">{s.productTitle}</p>
                  <p className="truncate text-xs text-dust">{s.buyerEmail}{s.paidAt ? ` · ${dayTime.format(new Date(s.paidAt))}` : ""}</p>
                </td>
                <td className="p-3 text-right"><Amount kobo={s.gross} /></td>
                <td className="p-3 text-right text-dust">{s.feeWaived ? "Waived" : <Amount kobo={s.platformFee ?? 0} />}</td>
                <td className="p-3 text-right text-dust"><Amount kobo={s.processingFee} /></td>
                <td className="p-3 text-right font-semibold"><Amount kobo={s.creatorNet ?? 0} /></td>
                <td className="p-3">
                  <StatusPill sale={s} />
                  <p className="mt-1 max-w-[14rem] truncate text-xs text-dust"><When sale={s} /></p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
