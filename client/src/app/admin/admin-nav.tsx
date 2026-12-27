"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Overview", exact: true },
  { href: "/admin/support", label: "Support" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/stores", label: "Stores" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/sales", label: "Sales" },
  { href: "/admin/ledger", label: "Ledger" },
  { href: "/admin/academy", label: "Academy" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/audit", label: "Audit log" },
];

export function AdminNav({ path = null }: { path?: string | null }) {
  return (
    <ul className="flex gap-1 overflow-x-auto pb-1">
      {LINKS.map((link) => {
        const active = path !== null && (link.exact ? path === link.href : path === link.href || path.startsWith(`${link.href}/`));
        return (
          <li key={link.href} className="shrink-0">
            <Link
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex h-9 items-center rounded-full px-3.5 text-sm font-medium transition-colors ${
                active ? "bg-forest text-cream" : "text-ink/75 hover:bg-sand/60 hover:text-ink"
              }`}
            >
              {link.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function ActiveAdminNav() {
  return <AdminNav path={usePathname()} />;
}
