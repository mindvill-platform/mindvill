import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { adminDate, adminFetch, type AdminReport } from "@/lib/admin";
import { reasonLabel } from "@/lib/reports";
import { productPath } from "@/lib/site";
import { Badge, Card, Empty, PageTitle, Skeleton } from "../parts";
import { ReasonAction } from "../reason-action";

export const metadata: Metadata = { title: "Reports" };

const TABS = [
  { value: "open", label: "To review" },
  { value: "actioned", label: "Taken down" },
  { value: "dismissed", label: "Dismissed" },
  { value: "all", label: "All" },
] as const;

export default function AdminReports({ searchParams }: PageProps<"/admin/reports">) {
  return (
    <>
      <PageTitle sub="From “Report this product” on product pages. Products with the most reports come first. Taking a product down closes every open report about it.">
        Product reports
      </PageTitle>
      <Suspense fallback={<Skeleton />}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Reports({ searchParams }: Pick<PageProps<"/admin/reports">, "searchParams">) {
  await getCurrentUser();
  const sp = await searchParams;
  const status = TABS.find((t) => t.value === sp.status)?.value ?? "open";
  const { reports } = await adminFetch<{ reports: AdminReport[] }>(`/reports?status=${status}`);

  return (
    <>
      <nav aria-label="Report status" className="mb-5 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={t.value === "open" ? "/admin/reports" : `/admin/reports?status=${t.value}`}
            aria-current={t.value === status ? "page" : undefined}
            className={`inline-flex h-9 items-center rounded-full px-4 text-sm font-semibold ${t.value === status ? "bg-forest text-cream" : "bg-sand/60 hover:bg-sand"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {reports.length === 0 ? (
        <Empty>{status === "open" ? "Nothing to review." : "No reports here."}</Empty>
      ) : (
        <ul className="space-y-3">
          {reports.map((r) => (
            <li key={r.id}>
              <Card className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      <a href={productPath(r.store.slug, r.product.slug)} target="_blank" rel="noopener" className="hover:underline">
                        {r.product.title}
                      </a>{" "}
                      <span className="font-normal text-dust">
                        by{" "}
                        <Link href={`/admin/stores/${r.store.id}`} className="text-accent hover:text-accent-dark">
                          {r.store.name}
                        </Link>
                      </span>
                    </p>
                    <p className="text-sm text-dust">
                      {reasonLabel(r.reason)} · {r.reporterEmail} · {adminDate.format(new Date(r.createdAt))}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {r.status === "open" && r.openOnProduct > 1 && <Badge tone="danger">{r.openOnProduct} open reports</Badge>}
                    {r.product.blockedAt && <Badge tone="danger">Taken down</Badge>}
                    {r.status !== "open" && <Badge tone={r.status === "actioned" ? "good" : "neutral"}>{r.status === "actioned" ? "Acted on" : "Dismissed"}</Badge>}
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-cream/70 p-3 text-sm leading-relaxed">{r.details}</p>
                {r.status === "open" ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <ReasonAction action="report.action" id={r.id} tone="danger" label="Take the product down"
                      prompt="Why take it down? The seller sees this reason." />
                    <ReasonAction action="report.dismiss" id={r.id} label="Dismiss"
                      prompt="Why is the product fine? (recorded in the audit log)" />
                  </div>
                ) : (
                  r.resolutionNote && <p className="mt-2 text-sm text-dust">Note: {r.resolutionNote}</p>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
