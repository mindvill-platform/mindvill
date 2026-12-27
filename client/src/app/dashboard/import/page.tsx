import { PageWorking } from "@/components/ui/working";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { apiFetch, type ProductSummary } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getMyStore } from "@/lib/data";
import { ImportWizard, type ImportKind } from "./import-wizard";

export const metadata: Metadata = { title: "Import from another platform" };

type ImportRecord = {
  id: string;
  kind: ImportKind;
  fileName: string;
  totalRows: number;
  created: number;
  skipped: number;
  failed: number;
  emailsSent: number;
  createdAt: string;
};

const when = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function ImportPage({ searchParams }: PageProps<"/dashboard/import">) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[1.9rem] font-medium leading-tight tracking-tight sm:text-[2.2rem]">Import</h1>
        <p className="mt-2 max-w-2xl text-dust">
          Moving from Selar, Gumroad, Paystack or a spreadsheet? Bring your products and customers with a CSV file. Customers keep
          access to what they bought, without paying again.
        </p>
      </div>
      <Suspense fallback={<PageWorking className="h-96" />}>
        <Importer searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Importer({ searchParams }: Pick<PageProps<"/dashboard/import">, "searchParams">) {
  await getCurrentUser();
  const store = await getMyStore();
  if (!store) {
    return (
      <p className="rounded-2xl border border-dashed border-sand p-8 text-center text-dust">
        <Link href="/dashboard/store" className="font-semibold text-accent">Create your store</Link> first, then import into it.
      </p>
    );
  }
  const [{ products }, { imports, limits }] = await Promise.all([
    apiFetch<{ products: ProductSummary[] }>("/products"),
    apiFetch<{ imports: ImportRecord[]; limits: { products: number; customers: number } }>("/imports"),
  ]);
  const kind = (await searchParams).kind === "customers" ? "customers" : null;

  return (
    <>
      <ImportWizard
        initialKind={kind}
        limits={limits}
        products={products
          .filter((p) => p.status !== "archived" && !p.blockedAt)
          .map((p) => ({ id: p.id, title: p.title, missing: p.kind === "service" ? !p.nextSteps : !p.fileCount }))}
      />
      {imports.length > 0 && (
        <section>
          <h2 className="font-display mb-3 text-2xl font-medium">Past imports</h2>
          <ul className="divide-y divide-sand overflow-hidden rounded-2xl border border-sand bg-paper text-sm">
            {imports.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <span className="min-w-0">
                  <span className="font-semibold">{i.kind === "products" ? "Products" : "Customers"}</span>
                  <span className="text-dust"> · {i.fileName}</span>
                </span>
                <span className="text-dust">
                  {i.created} added{i.skipped ? `, ${i.skipped} skipped` : ""}
                  {i.failed ? `, ${i.failed} with problems` : ""}
                  {i.kind === "customers" && i.emailsSent ? `, ${i.emailsSent} emailed` : ""} · {when.format(new Date(i.createdAt))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
