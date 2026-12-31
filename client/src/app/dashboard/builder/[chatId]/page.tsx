import { PageWorking } from "@/components/ui/working";
import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { apiFetch, ApiError, type BuilderDetail } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getMyStore } from "@/lib/data";
import { Alert } from "@/components/ui/alert";
import { Workspace } from "./workspace";
import { brand } from "@/lib/brand";

export const metadata: Metadata = { title: brand.ai };

export default function BuilderChatPage({ params }: PageProps<"/dashboard/builder/[chatId]">) {
  return (
    <Suspense fallback={<PageWorking className="h-[70dvh]" />}>
      <Chat params={params} />
    </Suspense>
  );
}

async function Chat({ params }: Pick<PageProps<"/dashboard/builder/[chatId]">, "params">) {
  await getCurrentUser();
  const { chatId } = await params;
  let detail: BuilderDetail;
  try {
    detail = await apiFetch<BuilderDetail>(`/builder/chats/${encodeURIComponent(chatId)}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return <Alert>{error instanceof ApiError ? error.message : "We couldn't load this chat."}</Alert>;
  }
  const store = await getMyStore().catch(() => null);
  return <Workspace key={chatId} initial={detail} storeName={store?.name ?? null} />;
}
