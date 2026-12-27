"use client";

import { useState, useTransition } from "react";
import type { Order } from "@/lib/api";
import { resendEmailAction, restoreAccessAction, revokeAccessAction, type OrderActionResult } from "./actions";
import { CopyLinkButton, WhatsAppLink, whatsappText } from "./share-link";

const small = "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[0.8rem] font-semibold transition-colors disabled:opacity-50";

export function OrderActions({ order }: { order: Order }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<OrderActionResult | null>(null);

  function run(action: (id: string) => Promise<OrderActionResult>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setResult(null);
    start(async () => setResult(await action(order.id)));
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {order.status === "paid" && order.downloadUrl && (
        <>
          <WhatsAppLink text={whatsappText(order.productTitle, order.downloadUrl, order.buyerName, order.productKind)} className={`${small} bg-[#1fa855]/10 text-leaf hover:bg-[#1fa855]/20`} />
          <CopyLinkButton url={order.downloadUrl} className={`${small} bg-sand/60 text-ink hover:bg-sand`} />
          <button type="button" disabled={pending} onClick={() => run(resendEmailAction)} className={`${small} bg-sand/60 text-ink hover:bg-sand`}>
            Resend email
          </button>
          {order.source === "manual" && (
            <button
              type="button"
              disabled={pending}
              onClick={() => run(revokeAccessAction, `Remove ${order.buyerEmail}'s access to "${order.productTitle}"? Their link will stop working.`)}
              className={`${small} text-clay hover:bg-clay/10`}
            >
              Remove access
            </button>
          )}
        </>
      )}
      {order.status === "revoked" && (
        <button type="button" disabled={pending} onClick={() => run(restoreAccessAction)} className={`${small} bg-sand/60 text-ink hover:bg-sand`}>
          Give access back
        </button>
      )}
      {result && (
        <span role="status" className={`text-xs ${result.ok ? "text-forest" : "text-clay"}`}>
          {result.ok ? result.message : result.error}
        </span>
      )}
    </div>
  );
}
