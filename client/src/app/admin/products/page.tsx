import { Suspense } from "react";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { adminFetch, type AdminProductRow } from "@/lib/admin";
import { Checkbox, Empty, PageTitle, SearchForm, Skeleton } from "../parts";
import { ProductRow } from "../row-parts";

export const metadata: Metadata = { title: "Products" };

export default function AdminProducts({ searchParams }: PageProps<"/admin/products">) {
  return (
    <>
      <PageTitle sub="Take down a product that breaks the rules. It disappears from the store and the seller can't republish it until you restore it.">
        Products
      </PageTitle>
      <Suspense fallback={<Skeleton />}>
        <Products searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Products({ searchParams }: Pick<PageProps<"/admin/products">, "searchParams">) {
  await getCurrentUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const blocked = sp.blocked === "1";
  const status = sp.status === "published" || sp.status === "draft" || sp.status === "archived" ? sp.status : "";
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (blocked) params.set("blocked", "1");
  if (status) params.set("status", status);
  const { products } = await adminFetch<{ products: AdminProductRow[] }>(`/products?${params}`);

  return (
    <>
      <SearchForm placeholder="Product or store" q={q}>
        <select name="status" defaultValue={status} className="h-10 rounded-full border border-sand bg-paper px-3 text-sm">
          <option value="">Any status</option>
          <option value="published">Live</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <Checkbox name="blocked" label="Taken down only" checked={blocked} />
      </SearchForm>
      {products.length === 0 ? (
        <Empty>No products match.</Empty>
      ) : (
        <ul className="divide-y divide-sand overflow-hidden rounded-[1.5rem] border border-sand bg-paper">
          {products.map((p) => (
            <ProductRow key={p.id} product={p} />
          ))}
        </ul>
      )}
    </>
  );
}
