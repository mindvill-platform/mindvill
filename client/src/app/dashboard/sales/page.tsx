import { PageWorking } from "@/components/ui/working";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { apiFetch, ApiError, hasContents, type OrdersResponse, type Order } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getMyProducts, getTeaching } from "@/lib/data";
import { Amount, HideAmountsToggle } from "@/components/dashboard/amounts";
import { GiveAccessForm, type GiveableProduct } from "./give-access-form";
import { OrderActions } from "./order-actions";
import { brand } from "@/lib/brand";
import { Chip } from "@/components/ui/chip";

export const metadata: Metadata = { title: "Sales" };

export default function SalesPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-[1.9rem] font-medium leading-tight tracking-tight sm:text-[2.2rem]">Sales</h1>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/import?kind=customers" className="inline-flex h-10 items-center rounded-full border border-sand bg-paper px-4 text-sm font-semibold hover:bg-sand/50">
            Import customers
          </Link>
          <HideAmountsToggle />
        </div>
      </div>
      <Suspense fallback={<PageWorking className="h-96" />}>
        <Sales />
      </Suspense>
    </div>
  );
}

async function Sales() {
  await getCurrentUser();
  let data: OrdersResponse;
  try {
    data = await apiFetch<OrdersResponse>("/orders");
  } catch (error) {
    if (error instanceof ApiError && error.code === "no_store") {
      return (
        <section className="rounded-2xl border border-sand bg-paper p-7 sm:p-10">
          <h2 className="font-display text-2xl font-medium">Create your store first</h2>
          <p className="mt-2 text-dust">Your sales will show up here once you have a store and products.</p>
          <Link href="/dashboard/store/new" className="mt-5 inline-flex h-11 items-center rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark">
            Create store
          </Link>
        </section>
      );
    }
    throw error;
  }

  const [products, teaching] = await Promise.all([getMyProducts(), getTeaching()]);
  const giveable: GiveableProduct[] = products
    .filter((p) => p.status !== "archived" && hasContents(p) && (p.kind !== "course" || teaching.allowed))
    .map((p) => ({ id: p.id, title: p.title, kind: p.kind, price: p.price }));

  return (
    <>
      <section className="grid grid-cols-2 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-sand bg-paper p-5">
          <p className="text-sm text-dust">Orders</p>
          <p className="font-display tabular mt-1 text-3xl font-medium">{data.totals.paidCount}</p>
        </div>
        <div className="rounded-2xl border border-sand bg-paper p-5">
          <p className="text-sm text-dust">Recorded income</p>
          <p className="font-display mt-1 text-3xl font-medium">
            <Amount kobo={data.totals.paidAmount} />
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-sand bg-paper p-5 sm:p-7">
        <h2 className="font-display text-2xl font-medium leading-tight">Add a customer yourself</h2>
        <p className="mt-1.5 max-w-2xl text-sm text-dust">
          Got paid by bank transfer, or giving something away? Add the person here and they get their own private link.
          Orders paid through your store show up by themselves.
        </p>
        <div className="mt-5 max-w-2xl">
          {giveable.length > 0 ? (
            <GiveAccessForm products={giveable} />
          ) : (
            <p className="rounded-2xl bg-cream p-4 text-sm text-dust">
              Finish setting up a product or service first.{" "}
              <Link href="/dashboard/products" className="font-semibold text-accent hover:text-accent-dark">
                Go to products
              </Link>
            </p>
          )}
        </div>
      </section>

      <section>
        <h2 className="font-display mb-3 text-2xl font-medium">Orders</h2>
        {data.orders.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-sand p-8 text-center text-dust">
            No orders yet. Sales from your store, and customers you add yourself, show up here.
          </p>
        ) : (
          <ul className="divide-y divide-sand overflow-hidden rounded-2xl border border-sand bg-paper">
            {data.orders.map((order) => (
              <OrderRow key={order.id} order={order} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "short", year: "numeric" });

function OrderRow({ order }: { order: Order }) {
  const inactive = order.status !== "paid";
  return (
    <li className={`p-4 sm:p-5 ${inactive ? "bg-cream/60" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`truncate font-semibold ${inactive ? "text-dust line-through" : ""}`}>{order.buyerName || order.buyerEmail}</p>
          <p className="truncate text-sm text-dust">
            {order.buyerName && <>{order.buyerEmail} · </>}
            {order.productTitle}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-semibold">
            {order.imported ? "Imported" : <Amount kobo={order.amount} zero="Gift" />}
          </p>
          <p className="text-xs text-dust">{dateFormat.format(new Date(order.paidAt ?? order.createdAt))}</p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        {order.heldAt && <Chip tone="waiting">On hold</Chip>}
        {order.status === "paid" && !order.heldAt && <Chip tone="good">{order.amount === 0 && !order.imported ? "Given" : "Paid"}</Chip>}
        <span className="rounded-lg bg-sand/70 px-2 py-1 font-medium text-ink/80">
          {order.imported ? "Imported" : order.source === "manual" ? "Added by you" : "Checkout"}
        </span>
        {order.status === "revoked" && <Chip tone="bad">Access removed</Chip>}
        {order.status === "refunded" && <Chip tone="idle">Refunded</Chip>}
        <span className="text-dust">
          {order.productKind !== "digital" && order.downloadCount === 0 ? (order.productKind === "service" ? "Service" : "Course") : order.downloadCount === 0 ? "Not downloaded yet" : `Downloaded ${order.downloadCount} ${order.downloadCount === 1 ? "time" : "times"}`}
        </span>
        {order.note && <span className="text-dust">· {order.note}</span>}
      </div>
      {order.heldAt && (
        <p className="mt-2 rounded-xl bg-clay/10 px-3 py-2 text-sm text-clay">
          On hold by the {brand.name} team: “{order.holdReason}”.{" "}
          <Link href={`/dashboard/support/new?order=${order.id}`} className="font-semibold underline">
            Ask about it
          </Link>
        </p>
      )}
      <div className="mt-3">
        <OrderActions order={order} />
      </div>
    </li>
  );
}
