import { PageWorking } from "@/components/ui/working";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { apiFetch, type Store } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { StoreForm } from "../store-form";
import { createStoreAction } from "../actions";

export const metadata: Metadata = { title: "Create your store" };

export default function NewStorePage() {
  return (
    <div className="mx-auto max-w-lg">
      <Link href="/dashboard" className="text-sm text-neutral-500 hover:text-neutral-800">
        ← Dashboard
      </Link>
      <h1 className="mt-3 font-display text-[2rem] font-medium leading-tight text-ink">Create your store</h1>
      <p className="mt-1 text-sm text-neutral-500">You can change all of this later.</p>
      <div className="mt-6 rounded-2xl border border-sand bg-paper p-5 sm:p-6">
        <Suspense fallback={<PageWorking className="h-80" />}>
          <NewStoreForm />
        </Suspense>
      </div>
    </div>
  );
}

async function NewStoreForm() {
  await getCurrentUser();
  const { store } = await apiFetch<{ store: Store | null }>("/stores/me");
  if (store) redirect("/dashboard/store"); // one store per seller
  return <StoreForm action={createStoreAction} submitLabel="Create store" pendingLabel="Creating…" />;
}
