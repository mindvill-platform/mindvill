import { PageWorking } from "@/components/ui/working";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { apiFetch, type Store } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { PictureUploader } from "./picture-uploader";
import { StoreForm } from "./store-form";
import { updateStoreAction } from "./actions";
import { FeePayerForm } from "./fee-payer-form";
import { getFeeTerms } from "@/lib/data";

export const metadata: Metadata = { title: "Store settings" };

export default function StoreSettingsPage() {
  return (
    <div className="mx-auto max-w-lg">
      <h1 className=" font-display text-[2rem] font-medium leading-tight text-ink">Store settings</h1>
      <div className="mt-6 rounded-2xl border border-sand bg-paper p-5 sm:p-6">
        <Suspense fallback={<PageWorking className="h-80" />}>
          <EditStoreForm />
        </Suspense>
      </div>
      <section className="mt-6 rounded-2xl border border-sand bg-paper p-5 sm:p-6">
        <h2 className="font-display text-2xl font-medium">Who pays the platform fee</h2>
        <div className="mt-3">
          <Suspense fallback={<div className="h-48 animate-pulse rounded-lg bg-neutral-100" />}>
            <FeeSettings />
          </Suspense>
        </div>
      </section>
    </div>
  );
}

async function EditStoreForm() {
  await getCurrentUser();
  const { store } = await apiFetch<{ store: Store | null }>("/stores/me");
  if (!store) redirect("/dashboard/store/new");
  return (
    <>
      <div className="mb-6 border-b border-sand pb-6">
        <PictureUploader storeName={store.name} url={store.logoUrl} />
      </div>
      <StoreForm
        action={updateStoreAction}
        initial={{ name: store.name, slug: store.slug, bio: store.bio }}
        submitLabel="Save changes"
        pendingLabel="Saving…"
      />
    </>
  );
}

async function FeeSettings() {
  await getCurrentUser();
  const terms = await getFeeTerms();
  if (!terms) return <p className="text-sm text-neutral-500">Fee settings couldn&apos;t load. Refresh to try again.</p>;
  return <FeePayerForm terms={terms} />;
}
