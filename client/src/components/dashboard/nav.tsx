"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import { BookIcon, BoxIcon, ChartIcon, ChatIcon, DotsIcon, HomeIcon, SparkIcon, StoreIcon, WalletIcon } from "./icons";

type Item = { href: string; label: string; icon: ComponentType<SVGProps<SVGSVGElement>>; exact?: boolean };

const HOME: Item = { href: "/dashboard", label: "Home", icon: HomeIcon, exact: true };
const PRODUCTS: Item = { href: "/dashboard/products", label: "Products", icon: BoxIcon };
const BUILDER: Item = { href: "/dashboard/builder", label: "AI builder", icon: SparkIcon };
const SALES: Item = { href: "/dashboard/sales", label: "Sales", icon: ChartIcon };
const PAYOUTS: Item = { href: "/dashboard/payouts", label: "Earnings", icon: WalletIcon };
const STORE: Item = { href: "/dashboard/store", label: "Store settings", icon: StoreIcon };
const SUPPORT: Item = { href: "/dashboard/support", label: "Support", icon: ChatIcon };
const ACADEMY: Item = { href: "/dashboard/academy", label: "Academy", icon: BookIcon };
const MORE: Item = { href: "/dashboard/more", label: "More", icon: DotsIcon };

const SIDEBAR = [HOME, PRODUCTS, BUILDER, SALES, PAYOUTS, STORE, SUPPORT];
const TABS = [HOME, PRODUCTS, SALES, PAYOUTS, MORE];

function isActive(item: Item, path: string | null) {
  if (!path) return false;
  if (item.exact) return path === item.href;
  if (item === MORE) return path.startsWith(MORE.href) || path.startsWith(STORE.href) || path.startsWith(SUPPORT.href) || path.startsWith(BUILDER.href) || path.startsWith(ACADEMY.href) || path.startsWith("/dashboard/pro/") || path === "/dashboard/pro";
  return path === item.href || path.startsWith(item.href + "/");
}

/** Sidebar links. Without `active` it renders the same list with nothing highlighted (used as the prerender fallback). */
export function SidebarNav({ path = null, items = SIDEBAR }: { path?: string | null; items?: Item[] }) {
  return (
    <ul className="space-y-1">
      {items.map((item) => {
        const active = isActive(item, path);
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`group flex h-11 items-center gap-3 rounded-2xl px-3.5 text-[0.95rem] font-medium transition-colors ${
                active ? "bg-forest text-cream" : "text-ink/75 hover:bg-sand/60 hover:text-ink"
              }`}
            >
              <Icon className={active ? "text-accent" : "text-dust group-hover:text-ink"} />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function ActiveSidebarNav() {
  return <SidebarNav path={usePathname()} />;
}

/** Below the other links, once the Academy has lessons and Pro is on sale (or they have it) */
export function AcademyNav() {
  return <SidebarNav path={usePathname()} items={[ACADEMY]} />;
}

export function TabBar({ path = null }: { path?: string | null }) {
  return (
    <ul className="grid grid-cols-5">
      {TABS.map((item) => {
        const active = isActive(item, path);
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-1 pb-2 pt-2.5 text-[0.7rem] font-semibold tracking-wide ${
                active ? "text-forest" : "text-dust"
              }`}
            >
              <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${active ? "bg-forest text-accent-light" : ""}`}>
                <Icon width={21} height={21} />
              </span>
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function ActiveTabBar() {
  return <TabBar path={usePathname()} />;
}
