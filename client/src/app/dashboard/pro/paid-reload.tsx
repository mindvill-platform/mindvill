"use client";

import { useEffect } from "react";

/**
 * The sidebar and banner read the plan at the same time as this page confirms the payment, so they can
 * still say "Go Pro". A full reload shows the new plan everywhere and drops the reference from the address.
 */
export function PaidReload() {
  useEffect(() => window.location.replace("/dashboard/pro?paid=1"), []);
  return <p role="status" className="rounded-[1.5rem] bg-forest/10 p-5 font-semibold text-forest">Payment received. Opening your plan…</p>;
}
