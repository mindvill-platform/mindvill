import { PageWorking } from "@/components/ui/working";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { apiFetch, ApiError, type OrdersResponse } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { formatNaira } from "@/lib/money";
import { NewTicketForm, type SaleOption } from "./new-ticket-form";

export const metadata: Metadata = { title: "New ticket" };

export default function NewTicketPage({ searchParams }: PageProps<"/dashboard/support/new">) {
  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/dashboard/support" className="text-sm font-semibold text-accent hover:text-accent-dark">
        ← Support
      </Link>
      <h1 className="font-display text-[2.4rem] font-medium leading-none tracking-tight">New ticket</h1>
      <section className="rounded-2xl border border-sand bg-paper p-5 sm:p-7">
        <Suspense fallback={<PageWorking className="h-80" />}>
          <Form searchParams={searchParams} />
        </Suspense>
      </section>
    </div>
  );
}

const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "short" });

async function Form({ searchParams }: Pick<PageProps<"/dashboard/support/new">, "searchParams">) {
  await getCurrentUser();
  const sp = await searchParams;
  // Sellers without a store can still ask for help, just without a sale to pick
  const sales: SaleOption[] = await apiFetch<OrdersResponse>("/orders")
    .then((r) =>
      r.orders.slice(0, 50).map((o) => ({
        id: o.id,
        label: `${o.buyerName || o.buyerEmail} · ${o.productTitle} · ${o.amount ? formatNaira(o.amount) : "Gift"} · ${day.format(new Date(o.paidAt ?? o.createdAt))}`,
      })),
    )
    .catch((error) => {
      if (error instanceof ApiError && error.code === "no_store") return [];
      throw error;
    });
  return <NewTicketForm sales={sales} initialOrderId={typeof sp.order === "string" ? sp.order : ""} />;
}
