import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { adminDate, adminFetch, type AdminStoreDetail } from "@/lib/admin";
import { storePath } from "@/lib/site";
import { AuditList, Badge, Card, Empty, Skeleton } from "../../parts";
import { LEGAL_DOCS } from "@/content/legal";
import { LEGAL_VERSIONS, type LegalKey } from "@/lib/legal";
import { OrderRow, ProductRow } from "../../row-parts";
import { ReasonAction } from "../../reason-action";
import { GiveProForm } from "./give-pro-form";
import { FeeWaiverForm } from "./fee-waiver-form";
import { describeFee } from "@/lib/fee-text";
import { formatAmount, formatUsd } from "@/lib/money";

export const metadata: Metadata = { title: "Store" };

export default function AdminStorePage({ params }: PageProps<"/admin/stores/[id]">) {
  return (
    <>
      <Link href="/admin/stores" className="text-sm font-semibold text-accent hover:text-accent-dark">
        ← All stores
      </Link>
      <Suspense fallback={<Skeleton h="h-96" />}>
        <StoreDetail params={params} />
      </Suspense>
    </>
  );
}

const kyc = { unverified: "Not verified", pending: "Verification pending", verified: "Verified", rejected: "Verification rejected" } as Record<string, string>;

async function StoreDetail({ params }: Pick<PageProps<"/admin/stores/[id]">, "params">) {
  await getCurrentUser();
  const { id } = await params;
  const data = await adminFetch<AdminStoreDetail>(`/stores/${encodeURIComponent(id)}`);
  const { store, owner } = data;

  return (
    <div className="mt-4 space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-medium leading-none tracking-tight">{store.name}</h1>
          <p className="mt-2 text-dust">
            <a href={storePath(store.slug)} target="_blank" rel="noreferrer" className="text-accent hover:text-accent-dark">
              /creator/{store.slug}
            </a>
            {" · "}since {adminDate.format(new Date(store.createdAt))}
          </p>
        </div>
        {store.heldAt ? <Badge tone="danger">On hold</Badge> : <Badge tone="good">Active</Badge>}
      </header>

      <Card className={`p-5 ${store.heldAt ? "border-clay/40 bg-clay/5" : ""}`}>
        {store.heldAt ? (
          <>
            <p className="font-semibold text-clay">On hold since {adminDate.format(new Date(store.heldAt))}</p>
            <p className="mt-1">“{store.holdReason}”</p>
            <p className="mt-2 text-sm text-dust">
              The store&apos;s public pages are hidden and the seller can&apos;t add new sales. They see the reason on their dashboard.
              Buyers who already paid keep their downloads.
            </p>
            <div className="mt-3">
              <ReasonAction action="store.release" id={store.id} label="Release store" prompt="Why release it? (recorded in the audit log)" />
            </div>
          </>
        ) : (
          <>
            <p className="font-semibold">Hold this store</p>
            <p className="mt-1 text-sm text-dust">
              Hides the store&apos;s public pages and pauses new sales while you look into something. The seller sees your reason.
              Buyers who already paid keep their downloads.
            </p>
            <div className="mt-3">
              <ReasonAction action="store.hold" id={store.id} tone="danger" label="Put on hold" prompt="Why put this store on hold? The seller sees this reason." />
            </div>
          </>
        )}
      </Card>

      <Card className="p-5">
        <h2 className="font-display text-xl font-medium">Owner</h2>
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div><dt className="text-dust">Name</dt><dd>{owner.fullName ?? "Not given"}</dd></div>
          <div><dt className="text-dust">Email</dt><dd>{owner.email}</dd></div>
          <div><dt className="text-dust">Phone</dt><dd>{owner.phone ?? "Not given"}</dd></div>
          <div><dt className="text-dust">Identity</dt><dd>{kyc[owner.kycStatus] ?? owner.kycStatus}</dd></div>
          <div><dt className="text-dust">Joined</dt><dd>{adminDate.format(new Date(owner.createdAt))}</dd></div>
          {owner.role === "admin" && <div><dt className="text-dust">Role</dt><dd>Admin</dd></div>}
        </dl>
        <h3 className="mt-5 text-sm font-semibold">Legal acceptances</h3>
        {data.legal.length === 0 ? (
          <p className="mt-1 text-sm text-dust">None recorded yet. They&apos;re asked to accept the next time they open the dashboard.</p>
        ) : (
          <ul className="mt-1 space-y-0.5 text-sm">
            {data.legal.map((a, i) => (
              <li key={i}>
                <span className="font-medium">{LEGAL_DOCS[a.document as LegalKey]?.title ?? a.document}</span>{" "}
                <span className="text-dust">
                  version {a.version}
                  {a.version !== LEGAL_VERSIONS[a.document as LegalKey] ? " (older)" : ""} · {a.context === "signup" ? "at signup" : a.context === "update" ? "accepted later" : "at checkout"} ·{" "}
                  {adminDate.format(new Date(a.acceptedAt))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-medium">Earnings</h2>
          <Link href={`/admin/ledger?store=${store.id}`} className="text-sm font-semibold text-accent hover:text-accent-dark">Ledger entries</Link>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
          {[
            ["Earned", data.earnings.earned],
            ["Awaiting settlement", data.earnings.awaitingSettlement],
            ["Settled to bank", data.earnings.settled],
            ["Refunded", data.earnings.refunded],
            ["Owed back", data.earnings.owedBack],
          ].map(([label, kobo]) => (
            <div key={label as string}>
              <dt className="text-dust">{label}</dt>
              <dd className={`font-display tabular text-xl ${label === "Owed back" && (kobo as number) > 0 ? "text-clay" : ""}`}>{formatAmount(kobo as number)}</dd>
            </div>
          ))}
        </dl>
        <form action={`/admin/stores/${store.id}/statement`} method="get" className="mt-4 flex flex-wrap items-end gap-2 text-sm">
          <label className="space-y-1"><span className="block font-medium">From</span><input type="date" name="from" required className="h-10 rounded-xl border border-sand bg-white px-3" /></label>
          <label className="space-y-1"><span className="block font-medium">To</span><input type="date" name="to" required className="h-10 rounded-xl border border-sand bg-white px-3" /></label>
          <button type="submit" className="inline-flex h-10 items-center rounded-full bg-sand/70 px-4 font-semibold hover:bg-sand">Download statement (CSV)</button>
        </form>
      </Card>

      <Card className="p-5">
        <h2 className="font-display text-xl font-medium">Fees</h2>
        <p className="mt-2 text-sm">
          {describeFee(data.feeTerms)}, paid by {data.feeTerms.feePayer === "customer" ? "the customer" : "the creator"}
          {data.feeTerms.feePayerIsDefault ? " (platform default)" : " (the creator's choice)"}.
        </p>
        {data.feeTerms.waiver ? (
          <p className={`mt-2 rounded-xl p-3 text-sm ${data.feeTerms.waiver.active ? "bg-forest/10 text-forest" : "bg-sand/60"}`}>
            Launch waiver {data.feeTerms.waiver.active ? "active" : "ended"}: no platform fee
            {data.feeTerms.waiver.until ? ` until ${adminDate.format(new Date(data.feeTerms.waiver.until))}` : ""}
            {data.feeTerms.waiver.until && data.feeTerms.waiver.limit !== null ? " or" : ""}
            {data.feeTerms.waiver.limit !== null ? ` until sales reach ${formatAmount(data.feeTerms.waiver.limit)}` : ""}. Sales so far:{" "}
            {formatAmount(data.feeTerms.waiver.used)}.
          </p>
        ) : (
          <p className="mt-2 text-sm text-dust">No fee waiver.</p>
        )}
        <FeeWaiverForm storeId={store.id} active={data.feeTerms.waiver?.active ?? false} />
      </Card>

      <Card className="p-5">
        <h2 className="font-display text-xl font-medium">Pro plan</h2>
        <p className="mt-2 text-sm">
          {data.pro.until && data.pro.active
            ? `On Pro until ${adminDate.format(new Date(data.pro.until))}.`
            : data.pro.until
              ? `Pro ended ${adminDate.format(new Date(data.pro.until))}.`
              : "Not on Pro."}
        </p>
        {data.ai.spentMicros > 0 && (
          <p className="mt-1 text-sm text-dust">
            AI builder this month: {formatUsd(data.ai.spentMicros)} of {formatUsd(data.ai.allowanceMicros)}.
          </p>
        )}
        {data.pro.payments.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {data.pro.payments.map((p) => (
              <li key={p.id}>
                {formatAmount(p.amount)} for one {p.period}
                <span className="text-dust"> · {adminDate.format(new Date(p.paidAt))}{p.status === "refunded" ? " · refunded" : ""} · </span>
                <span className="break-all font-mono text-xs text-dust">{p.reference}</span>
              </li>
            ))}
          </ul>
        )}
        <GiveProForm storeId={store.id} />
        {data.pro.active && (
          <div className="mt-3">
            <ReasonAction action="pro.end" id={store.id} tone="danger" label="End Pro now" prompt="Why end it? This doesn't refund anything: refunds are made in Paystack." />
          </div>
        )}
      </Card>

      <section>
        <h2 className="font-display mb-3 text-2xl font-medium">Products</h2>
        {data.products.length === 0 ? (
          <Empty>No products yet.</Empty>
        ) : (
          <ul className="divide-y divide-sand overflow-hidden rounded-[1.5rem] border border-sand bg-paper">
            {data.products.map((p) => (
              <ProductRow key={p.id} product={{ ...p, store: { id: store.id, name: store.name, slug: store.slug } }} showStore={false} />
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-display mb-3 text-2xl font-medium">Sales</h2>
        {data.orders.length === 0 ? (
          <Empty>No sales yet.</Empty>
        ) : (
          <ul className="divide-y divide-sand overflow-hidden rounded-[1.5rem] border border-sand bg-paper">
            {data.orders.map((o) => (
              <OrderRow key={o.id} order={o} showStore={false} />
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-display mb-3 text-2xl font-medium">History</h2>
        <AuditList entries={data.audit} empty="No admin actions on this store yet." />
      </section>
    </div>
  );
}
