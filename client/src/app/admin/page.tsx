import { Suspense } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { adminFetch, type Overview } from "@/lib/admin";
import { formatAmount, formatNaira, formatUsd } from "@/lib/money";
import { AuditList, Card, PageTitle, Skeleton } from "./parts";

export default function AdminHome() {
  return (
    <>
      <PageTitle sub="Everything here is recorded in the audit log with who did it and why.">Overview</PageTitle>
      <Suspense fallback={<Skeleton />}>
        <OverviewData />
      </Suspense>
    </>
  );
}

function Stat({ label, value, href, note }: { label: string; value: string | number; href?: string; note?: string }) {
  const body = (
    <>
      <p className="text-sm text-dust">{label}</p>
      <p className="font-display tabular mt-1 text-3xl font-medium">{value}</p>
      {note && <p className="mt-1 text-xs text-dust">{note}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="block rounded-[1.5rem] border border-sand bg-paper p-5 transition-colors hover:border-forest/40">
      {body}
    </Link>
  ) : (
    <Card className="p-5">{body}</Card>
  );
}

async function OverviewData() {
  await getCurrentUser();
  const data = await adminFetch<Overview>("/overview");
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Accounts" value={data.users} />
        <Stat label="Stores" value={data.stores.total} href="/admin/stores" note={`${data.stores.newThisWeek} new this week`} />
        <Stat label="Live products" value={data.products.published} href="/admin/products?status=published" note={`${data.products.total} in total`} />
        <Stat label="Paid orders" value={data.orders.paid} href="/admin/sales" note={`${formatNaira(data.orders.paidAmount)} recorded`} />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat label="Open tickets" value={data.support.unresolved} href="/admin/support" />
        <Stat
          label="Past the response target"
          value={data.support.overdue}
          href="/admin/support?overdue=1"
          note={data.support.overduePayout ? `${data.support.overduePayout} about payouts` : undefined}
        />
        <Stat label="Product reports to review" value={data.reports.open} href="/admin/reports" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat label="Stores on hold" value={data.stores.held} href="/admin/stores?held=1" />
        <Stat label="Products taken down" value={data.products.blocked} href="/admin/products?blocked=1" />
        <Stat label="Sales on hold" value={data.orders.held} href="/admin/sales?held=1" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
        <Stat
          label="Ledger"
          value={data.ledger.balanced ? "Balanced" : "Unbalanced"}
          href="/admin/ledger"
          note={`${data.ledger.transactions} transactions`}
        />
        <Stat label="Creator earnings awaiting settlement" value={formatAmount(data.ledger.awaitingSettlement)} href="/admin/ledger" />
        <Stat label="Platform fees earned" value={formatAmount(data.ledger.platformFees)} href="/admin/ledger" />
        <Stat label="Creators on Pro" value={data.pro.members} note={`${formatAmount(data.pro.paid)} paid for Pro`} />
        <Stat label="AI builder cost this month" value={formatUsd(data.ai.spentMicros)} href="/admin/settings" note={`Up to ${formatUsd(data.ai.allowanceMicros)} for each creator`} />
      </div>
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-display text-2xl font-medium">Recent admin actions</h2>
          <Link href="/admin/audit" className="text-sm font-semibold text-accent hover:text-accent-dark">
            Full audit log
          </Link>
        </div>
        <AuditList entries={data.recentActions} />
      </section>
    </div>
  );
}
