import { Suspense } from "react";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { adminFetch, type AdminOrderRow } from "@/lib/admin";
import { Checkbox, Empty, PageTitle, SearchForm, Skeleton } from "../parts";
import { OrderRow } from "../row-parts";

export const metadata: Metadata = { title: "Sales" };

export default function AdminSales({ searchParams }: PageProps<"/admin/sales">) {
  return (
    <>
      <PageTitle sub="Hold a single sale while you look into it. The seller sees your reason. The payment provider still pays them for it, so to stop the money, refund the customer in Paystack.">Sales</PageTitle>
      <Suspense fallback={<Skeleton />}>
        <Sales searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Sales({ searchParams }: Pick<PageProps<"/admin/sales">, "searchParams">) {
  await getCurrentUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const held = sp.held === "1";
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (held) params.set("held", "1");
  const { orders } = await adminFetch<{ orders: AdminOrderRow[] }>(`/orders?${params}`);

  return (
    <>
      <SearchForm placeholder="Buyer email, product, store or payment reference" q={q}>
        <Checkbox name="held" label="On hold only" checked={held} />
      </SearchForm>
      {orders.length === 0 ? (
        <Empty>No sales match.</Empty>
      ) : (
        <ul className="divide-y divide-sand overflow-hidden rounded-[1.5rem] border border-sand bg-paper">
          {orders.map((o) => (
            <OrderRow key={o.id} order={o} />
          ))}
        </ul>
      )}
    </>
  );
}
