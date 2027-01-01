"use client";

import Link from "next/link";
import { useId, type ComponentType, type SVGProps } from "react";
import { BoxIcon, ClockIcon, EyeIcon, LockIcon, PeopleIcon, TrophyIcon, WalletIcon } from "@/components/dashboard/icons";
import { NetPreview } from "@/components/dashboard/net-preview";
import type { FeeTerms } from "@/lib/api";
import type { CourseAccess } from "@/lib/course-access";
import { input } from "@/lib/looks";
import type { Rules } from "./actions";

/** What the choices need to know about the rest of the store */
export type AccessOptions = { fees: FeeTerms | null; products: { id: string; title: string }[]; community: { open: boolean; levels: string[] } | null };

const CHOICES: { id: CourseAccess; title: string; text: string; icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { id: "open", title: "Free for everyone", text: "Anyone with a free account can take it.", icon: EyeIcon },
  { id: "purchase", title: "One-time purchase", text: "They pay once and keep it for good.", icon: WalletIcon },
  { id: "members", title: "Community members", text: "Everyone in your community gets it.", icon: PeopleIcon },
  { id: "level", title: "Unlock at a level", text: "Members earn it by being active.", icon: TrophyIcon },
  { id: "time", title: "Unlock after some days", text: "Opens a while after a member joins.", icon: ClockIcon },
  { id: "product", title: "Comes with a product", text: "Buyers of a product get it too.", icon: BoxIcon },
  { id: "private", title: "Private", text: "Only people you add yourself.", icon: LockIcon },
];
const FOR_MEMBERS: CourseAccess[] = ["members", "level", "time"];

export function AccessPicker({ value, onChange, options, errors }: { value: Rules; onChange: (rules: Rules) => void; options: AccessOptions; errors: Record<string, string[]> }) {
  const id = useId();
  const set = (changes: Partial<Rules>) => onChange({ ...value, ...changes });
  const { fees, products, community } = options;
  const wrong = (field: string) => errors[field]?.[0] && <p id={`${id}-${field}-error`} role="alert" className="text-sm text-clay">{errors[field][0]}</p>;
  return (
    <fieldset>
      <legend className="sr-only">Who can open this course</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {CHOICES.map(({ id: access, title, text, icon: Icon }) => {
          const on = value.access === access;
          return (
            <label key={access} className={`flex cursor-pointer gap-3 rounded-xl border p-3.5 has-focus-visible:outline-2 has-focus-visible:outline-accent ${on ? "border-accent bg-accent/6" : "border-sand bg-white hover:border-dust/50"}`}>
              <input type="radio" name={`${id}-access`} checked={on} onChange={() => set({ access })} className="sr-only" />
              <Icon className={`mt-0.5 shrink-0 ${on ? "text-accent" : "text-dust"}`} />
              <span className="min-w-0">
                <span className="block font-semibold leading-snug">{title}</span>
                <span className="mt-0.5 block text-sm leading-snug text-dust">{text}</span>
              </span>
            </label>
          );
        })}
      </div>

      <div className="mt-4 space-y-2 empty:hidden">
        {value.access === "purchase" && (
          <>
            <label htmlFor={`${id}-price`} className="block text-sm font-semibold">Price</label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-dust">₦</span>
              <input id={`${id}-price`} inputMode="decimal" autoComplete="off" placeholder="15,000" value={value.price} onChange={(e) => set({ price: e.target.value })} aria-invalid={Boolean(errors.price) || undefined} className={`${input} pl-8`} />
            </div>
            {wrong("price") || <p className="text-sm text-dust">In naira. The lowest price is ₦100.</p>}
            {fees && !errors.price && <NetPreview price={value.price} terms={fees} />}
          </>
        )}
        {value.access === "level" && (
          <>
            <label htmlFor={`${id}-level`} className="block text-sm font-semibold">Members need to reach</label>
            <select id={`${id}-level`} value={value.level ?? 2} onChange={(e) => set({ level: Number(e.target.value) })} className={input}>
              {[2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>Level {n}{community ? `: ${community.levels[n - 1]}` : ""}</option>)}
            </select>
            {wrong("courseLevel") || <p className="text-sm text-dust">People go up a level when others like what they post.</p>}
          </>
        )}
        {value.access === "time" && (
          <>
            <label htmlFor={`${id}-days`} className="block text-sm font-semibold">Days after they join your community</label>
            <input id={`${id}-days`} type="number" min={1} max={365} value={value.days ?? ""} onChange={(e) => set({ days: e.target.value ? Number(e.target.value) : null })} className={`${input} max-w-40`} />
            {wrong("courseDays") || <p className="text-sm text-dust">Good for a bonus that rewards people who stay.</p>}
          </>
        )}
        {value.access === "product" && (
          products.length ? (
            <>
              <label htmlFor={`${id}-product`} className="block text-sm font-semibold">Which product?</label>
              <select id={`${id}-product`} value={value.productId ?? ""} onChange={(e) => set({ productId: e.target.value || null })} className={input}>
                <option value="">Choose a product</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
              {wrong("courseProductId") || <p className="text-sm text-dust">Anyone who has already bought it gets the course too.</p>}
            </>
          ) : (
            <p className="rounded-xl bg-sand/40 p-3 text-sm">You have nothing else in your store yet. <Link href="/dashboard/products/new" className="font-semibold text-accent">Add a product</Link> first, then come back.</p>
          )
        )}
        {value.access === "private" && <p className="text-sm text-dust">It won’t show in your store or the Academy. Give it to someone from <Link href="/dashboard/sales" className="font-semibold text-accent">Sales</Link>, under “Add a customer yourself”.</p>}
        {FOR_MEMBERS.includes(value.access) && !community?.open && (
          <p className="rounded-xl bg-chip-amber/10 p-3 text-sm">
            Your community isn’t open yet. You can save this now, and <Link href="/dashboard/community" className="font-semibold text-accent">open your community</Link> before you publish the course.
          </p>
        )}
      </div>
    </fieldset>
  );
}

export const startingRules: Rules = { access: "open", price: "", level: 2, days: 7, productId: null };
