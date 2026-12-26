import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { LogoMark } from "@/components/marketing/logo";
import { brand } from "@/lib/brand";
import { ActiveAdminNav, AdminNav } from "./admin-nav";

export const metadata: Metadata = {
  title: { default: "Admin", template: `%s · Admin · ${brand.name}` },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="console min-h-full flex-1 bg-cream text-ink">
      <header className="border-b border-sand bg-paper/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 pt-5 sm:px-6 lg:px-10">
          <div className="flex items-center justify-between gap-4">
            <Link href="/admin" className="inline-flex items-center gap-2 text-xl font-bold leading-none tracking-tight">
            <LogoMark id="mv-admin" className="h-6 w-auto" /> {brand.name} <span className="text-base font-medium text-dust">Admin</span>
            </Link>
            <Link href="/dashboard" className="text-sm font-semibold text-accent hover:text-accent-dark">
              Back to dashboard
            </Link>
          </div>
          <nav aria-label="Admin">
            <Suspense fallback={<AdminNav />}>
              <ActiveAdminNav />
            </Suspense>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-10">{children}</main>
    </div>
  );
}
