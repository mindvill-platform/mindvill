"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import { BookIcon, BoxIcon, ChartIcon, ChatIcon, DotsIcon, HomeIcon, PeopleIcon, PlayIcon, SparkIcon, StoreIcon, WalletIcon } from "./icons";
import { brand } from "@/lib/brand";

type Item = { href: string; label: string; icon: ComponentType<SVGProps<SVGSVGElement>>; exact?: boolean };

const HOME: Item = { href: "/dashboard", label: "Home", icon: HomeIcon, exact: true };
const PRODUCTS: Item = { href: "/dashboard/products", label: "Products", icon: BoxIcon };
const COURSES: Item = { href: "/dashboard/courses", label: "Courses", icon: PlayIcon };
const COMMUNITY: Item = { href: "/dashboard/community", label: "Community", icon: PeopleIcon };
const BUILDER: Item = { href: "/dashboard/builder", label: brand.ai, icon: SparkIcon };
const SALES: Item = { href: "/dashboard/sales", label: "Sales", icon: ChartIcon };
const PAYOUTS: Item = { href: "/dashboard/payouts", label: "Earnings", icon: WalletIcon };
const STORE: Item = { href: "/dashboard/store", label: "Store settings", icon: StoreIcon };
const SUPPORT: Item = { href: "/dashboard/support", label: "Support", icon: ChatIcon };
const ACADEMY: Item = { href: "/dashboard/academy", label: "Academy", icon: BookIcon };
const MORE: Item = { href: "/dashboard/more", label: "More", icon: DotsIcon };

// Two groups, with a line between: selling and teaching, then the store and help
const SELLING = [HOME, PRODUCTS, COURSES, COMMUNITY, BUILDER, SALES, PAYOUTS];
const RUNNING = [STORE, SUPPORT];
const TABS = [HOME, PRODUCTS, SALES, PAYOUTS, MORE];

function isActive(item: Item, path: string | null) {
  if (!path) return false;
  if (item.exact) return path === item.href;
  if (item === MORE) return [MORE, STORE, SUPPORT, BUILDER, ACADEMY, COURSES, COMMUNITY].some((i) => path.startsWith(i.href)) || path.startsWith("/dashboard/pro/") || path === "/dashboard/pro";
  return path === item.href || path.startsWith(item.href + "/");
}

function Links({ path, items }: { path: string | null; items: Item[] }) {
  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const active = isActive(item, path);
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`group flex h-10 items-center gap-3 rounded-xl border px-3 text-[0.92rem] font-medium ${
                active ? "border-sand bg-paper text-ink shadow-[0_1px_2px_rgba(0,0,0,.05)]" : "border-transparent text-dust hover:bg-sand/50 hover:text-ink"
              }`}
            >
              <Icon className={active ? "text-accent" : "transition-transform duration-200 group-hover:scale-110"} />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Sidebar links. Without `path` it's the same list with nothing highlighted (used as the prerender fallback). */
export function SidebarNav({ path = null }: { path?: string | null }) {
  return (
    <>
      <Links path={path} items={SELLING} />
      <hr className="my-3 border-sand" />
      <Links path={path} items={RUNNING} />
    </>
  );
}

export function ActiveSidebarNav() {
  return <SidebarNav path={usePathname()} />;
}

/** Below the other links, once the Academy has lessons */
export function AcademyNav() {
  return <Links path={usePathname()} items={[ACADEMY]} />;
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
                active ? "text-ink" : "text-dust"
              }`}
            >
              <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${active ? "bg-accent/12 text-accent" : ""}`}>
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
