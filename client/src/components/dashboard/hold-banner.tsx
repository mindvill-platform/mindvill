import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { brand } from "@/lib/brand";
import { getMyStore } from "@/lib/data";

/** Tells the seller, on every dashboard page, that their store is on hold and why (Addendum A §4). */
export async function HoldBanner() {
  await getCurrentUser();
  const store = await getMyStore().catch(() => null);
  if (!store?.heldAt) return null;
  return (
    <div role="alert" className="mb-6 rounded-2xl border border-clay/30 bg-clay/10 p-5 text-ink">
      <p className="font-semibold text-clay">Your store is on hold</p>
      <p className="mt-1">“{store.holdReason}”</p>
      <p className="mt-2 text-sm text-dust">
        While it&apos;s on hold, your store page is hidden and new sales are paused. People who already paid can still open what they bought.
        Questions?{" "}
        <Link href="/dashboard/support/new" className="font-semibold text-accent hover:text-accent-dark">
          Open a support ticket
        </Link>{" "}
        or email{" "}
        <a href={`mailto:${brand.supportEmail}`} className="font-semibold text-accent hover:text-accent-dark">
          {brand.supportEmail}
        </a>
        .
      </p>
    </div>
  );
}
