import { Suspense } from "react";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { adminDate, adminFetch, type Setting } from "@/lib/admin";
import { PageTitle, Skeleton } from "../parts";
import { SettingForm } from "../setting-form";

export const metadata: Metadata = { title: "Settings" };

export default function AdminSettings() {
  return (
    <>
      <PageTitle sub="Platform values you can change without a new release. Every change is recorded with your reason.">Settings</PageTitle>
      <Suspense fallback={<Skeleton h="h-96" />}>
        <Settings />
      </Suspense>
    </>
  );
}

async function Settings() {
  await getCurrentUser();
  const { settings } = await adminFetch<{ settings: Setting[] }>("/settings");
  const groups = [...new Set(settings.map((s) => s.group))];

  return (
    <div className="space-y-8">
      {groups.map((group) => (
        <section key={group}>
          <h2 className="font-display mb-3 text-2xl font-medium">{group}</h2>
          <div className="divide-y divide-sand overflow-hidden rounded-[1.5rem] border border-sand bg-paper">
            {settings
              .filter((s) => s.group === group)
              .map((s) => (
                <SettingForm key={`${s.key}-${s.updatedAt ?? "default"}`} setting={s} updated={s.updatedAt ? adminDate.format(new Date(s.updatedAt)) : null} />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
