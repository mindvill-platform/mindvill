import Link from "next/link";
import type { PayoutAccount, ProductSummary, Store } from "@/lib/api";
import { STORE_PAGES_LIVE } from "@/lib/site";
import { AdirePattern } from "./adire";
import { ArrowIcon, CheckIcon, LockIcon } from "./icons";

type Step = {
  title: string;
  detail: string;
  state: "done" | "todo" | "locked";
  action?: { href: string; label: string };
};

export function buildSteps(store: Store | null, products: ProductSummary[], payout: { open: boolean; account: PayoutAccount | null } | null): Step[] {
  const firstDraft = products.find((p) => p.status === "draft");
  const hasLive = products.some((p) => p.status === "published");
  return [
    {
      title: "Create your store",
      detail: store ? `${store.name} is set up.` : "Pick a name and a short link buyers will remember.",
      state: store ? "done" : "todo",
      action: { href: "/dashboard/store/new", label: "Create store" },
    },
    {
      title: "Add your first product",
      detail: products.length ? `${products.length} added so far.` : "An ebook, template, course or preset. Upload it once, sell it on repeat.",
      state: products.length ? "done" : "todo",
      action: { href: "/dashboard/products/new", label: "Add product" },
    },
    {
      title: "Publish it",
      detail: hasLive ? "At least one product is live." : "Add a file, set a price, then publish.",
      state: hasLive ? "done" : "todo",
      ...(firstDraft ? { action: { href: `/dashboard/products/${firstDraft.id}`, label: "Finish it" } } : {}),
    },
    {
      // Done once buyers have something to land on; the share kit beside this panel does the sharing
      title: hasLive && STORE_PAGES_LIVE ? "Your store is live" : "Share your store link",
      detail: !STORE_PAGES_LIVE
        ? "Unlocks when store pages go live."
        : hasLive
          ? "Send the link to WhatsApp, X and your bio."
          : "Opens up once a product is published.",
      state: !STORE_PAGES_LIVE ? "locked" : hasLive ? "done" : "todo",
    },
    {
      title: "Add your payout bank account",
      detail: payout?.account
        ? `${payout.account.bankName}, account ending ${payout.account.accountLast4}.`
        : payout?.open
          ? "Customers can pay once it's added. Your share goes straight there."
          : "Opens soon. Any Nigerian bank.",
      state: payout?.account ? "done" : payout?.open ? "todo" : "locked",
      action: { href: "/dashboard/payouts#bank", label: "Add bank account" },
    },
  ];
}

function headline(steps: Step[]) {
  if (steps[0]!.state !== "done") return "Let’s set up your store.";
  if (steps[1]!.state !== "done") return "Add the first thing you’ll sell.";
  if (steps[2]!.state !== "done") return "Publish your first product.";
  if (steps[4]!.state === "todo") return "Add your bank account to get paid.";
  return "You’re ready for your first sale.";
}

export function SetupSteps({ steps }: { steps: Step[] }) {
  const done = steps.filter((s) => s.state === "done").length;
  // Only the first unfinished step gets a button, so there's always one obvious next move.
  const current = steps.findIndex((s) => s.state === "todo");

  return (
    <section className="relative isolate overflow-hidden rounded-2xl border border-cream/10 bg-forest p-6 text-cream shadow-[0_1px_0_rgba(255,255,255,0.06)_inset,0_24px_48px_-28px_rgba(11,22,43,0.7)] sm:p-8">
      <AdirePattern className="pointer-events-none absolute inset-0 -z-10 text-cream/[0.11]" />
      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-accent-light">Getting started</p>
      <h2 className="font-display mt-3 max-w-md text-[2rem] font-medium leading-[1.05] sm:text-[2.6rem]">{headline(steps)}</h2>

      <div className="mt-6 flex items-center gap-4">
        <div className="flex flex-1 gap-1.5" aria-hidden="true">
          {steps.map((s, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${s.state === "done" ? "bg-accent-light" : "bg-cream/15"}`} />
          ))}
        </div>
        <p className="tabular shrink-0 text-sm text-cream/70">
          <span className="font-semibold text-cream">{done}</span> of {steps.length} done
        </p>
      </div>

      <ol className="mt-4 divide-y divide-cream/10">
        {steps.map((step, i) => (
          <li key={step.title} className="flex items-center gap-4 py-4">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                step.state === "done"
                  ? "bg-accent text-white"
                  : step.state === "locked"
                    ? "border border-dashed border-cream/25 text-cream/45"
                    : i === current
                      ? "bg-cream text-forest"
                      : "border border-cream/30 text-cream/80"
              }`}
            >
              {step.state === "done" ? <CheckIcon width={17} height={17} strokeWidth={2.5} /> : step.state === "locked" ? <LockIcon width={15} height={15} /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`font-semibold ${step.state === "todo" ? "text-cream" : "text-cream/65"}`}>
                {step.title}
                {step.state === "locked" && (
                  <span className="ml-2 rounded-full bg-cream/10 px-2 py-0.5 align-middle text-[0.65rem] font-semibold uppercase tracking-wider text-cream/60">
                    Soon
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-sm text-cream/55">{step.detail}</p>
            </div>
            {i === current && step.action && (
              <Link
                href={step.action.href}
                className="group hidden h-10 shrink-0 items-center gap-2 rounded-full bg-cream px-4 text-sm font-semibold text-forest transition-transform hover:-translate-y-px sm:inline-flex"
              >
                {step.action.label}
                <ArrowIcon width={16} height={16} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            )}
          </li>
        ))}
      </ol>

      {/* On phones the action sits under the list as one full-width button: easier to hit with a thumb */}
      {current !== -1 && steps[current]!.action && (
        <Link
          href={steps[current]!.action!.href}
          className="mt-2 flex h-12 items-center justify-center gap-2 rounded-full bg-cream text-[0.95rem] font-semibold text-forest sm:hidden"
        >
          {steps[current]!.action!.label}
          <ArrowIcon width={17} height={17} />
        </Link>
      )}
      {current === -1 && steps.some((s) => s.state === "locked") && (
        <p className="mt-2 text-sm text-cream/70">Online payments open soon. That step will unlock by itself.</p>
      )}
    </section>
  );
}
