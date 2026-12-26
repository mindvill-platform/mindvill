"use client";

import { useEffect } from "react";
import { Working } from "@/components/ui/working";

/**
 * The sidebar and banner read the plan at the same time as this page confirms the payment, so they can
 * still say "Go Pro". A full reload shows the new plan everywhere and drops the reference from the address.
 */
export function PaidReload() {
  useEffect(() => window.location.replace("/dashboard/pro?paid=1"), []);
  return <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-leaf/10 p-5 font-semibold text-leaf"><p>Payment received.</p><Working label="Opening your plan" /></div>;
}
