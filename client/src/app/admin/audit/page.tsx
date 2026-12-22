import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { adminFetch, type AuditEntry } from "@/lib/admin";
import { AuditList, PageTitle, Skeleton } from "../parts";

export const metadata: Metadata = { title: "Audit log" };

export default function AdminAudit({ searchParams }: PageProps<"/admin/audit">) {
  return (
    <>
      <PageTitle sub="Every admin action: who, when, what and why. Entries can't be edited or deleted.">Audit log</PageTitle>
      <Suspense fallback={<Skeleton />}>
        <Audit searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Audit({ searchParams }: Pick<PageProps<"/admin/audit">, "searchParams">) {
  await getCurrentUser();
  const sp = await searchParams;
  const before = typeof sp.before === "string" ? sp.before : "";
  const { entries } = await adminFetch<{ entries: AuditEntry[] }>(`/audit${before ? `?before=${encodeURIComponent(before)}` : ""}`);
  const last = entries.at(-1);

  return (
    <>
      <AuditList entries={entries} />
      <div className="mt-4 flex gap-4 text-sm font-semibold">
        {before && (
          <Link href="/admin/audit" className="text-accent hover:text-accent-dark">
            ← Newest
          </Link>
        )}
        {entries.length === 100 && last && (
          <Link href={`/admin/audit?before=${encodeURIComponent(last.createdAt)}`} className="text-accent hover:text-accent-dark">
            Older →
          </Link>
        )}
      </div>
    </>
  );
}
