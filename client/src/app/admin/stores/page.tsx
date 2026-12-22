import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { adminDate, adminFetch, type AdminStoreRow } from "@/lib/admin";
import { Badge, Checkbox, Empty, PageTitle, SearchForm, Skeleton } from "../parts";

export const metadata: Metadata = { title: "Stores" };

export default function AdminStores({ searchParams }: PageProps<"/admin/stores">) {
  return (
    <>
      <PageTitle sub="Search by store name, link or the owner's email. Open a store to put it on hold.">Stores</PageTitle>
      <Suspense fallback={<Skeleton />}>
        <Stores searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Stores({ searchParams }: Pick<PageProps<"/admin/stores">, "searchParams">) {
  await getCurrentUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const held = sp.held === "1";
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (held) params.set("held", "1");
  const { stores } = await adminFetch<{ stores: AdminStoreRow[] }>(`/stores?${params}`);

  return (
    <>
      <SearchForm placeholder="Store, link or email" q={q}>
        <Checkbox name="held" label="On hold only" checked={held} />
      </SearchForm>
      {stores.length === 0 ? (
        <Empty>No stores match.</Empty>
      ) : (
        <ul className="divide-y divide-sand overflow-hidden rounded-[1.5rem] border border-sand bg-paper">
          {stores.map((s) => (
            <li key={s.id}>
              <Link href={`/admin/stores/${s.id}`} className="flex items-start justify-between gap-4 p-4 hover:bg-cream/60">
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {s.name} <span className="font-normal text-dust">/{s.slug}</span>
                  </p>
                  <p className="truncate text-sm text-dust">
                    {s.ownerName ? `${s.ownerName} · ` : ""}
                    {s.ownerEmail}
                  </p>
                  {s.heldAt && <p className="mt-1 text-sm text-clay">On hold: {s.holdReason}</p>}
                </div>
                <div className="shrink-0 text-right text-sm">
                  {s.heldAt ? <Badge tone="danger">On hold</Badge> : <Badge tone="good">Active</Badge>}
                  <p className="mt-1 text-dust">
                    {s.productCount} products · {s.paidOrders} orders
                  </p>
                  <p className="text-xs text-dust">Since {adminDate.format(new Date(s.createdAt))}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {stores.length === 100 && <p className="mt-3 text-sm text-dust">Showing the newest 100. Search to narrow it down.</p>}
    </>
  );
}
