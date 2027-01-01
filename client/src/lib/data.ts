import "server-only";
import { cache } from "react";
import { apiFetch, type AcademyCourse, type CreatorCourse, type EarningsTotals, type FeeTerms, type Insights, type PayoutAccount, type ProductSummary, type ProPlan, type Profile, type Store, type Teaching } from "./api";

// Deduplicated per request: the layout and the page can both ask without a second API call.
export const getProfile = cache(async () => (await apiFetch<{ profile: Profile }>("/me")).profile);
export const getMyStore = cache(async () => (await apiFetch<{ store: Store | null }>("/stores/me")).store);
/** The store's fee terms, or null if they can't be loaded (the editor then just doesn't show "You'll get") */
export const getFeeTerms = cache(async () => {
  try {
    return (await apiFetch<{ terms: FeeTerms }>("/wallet/terms")).terms;
  } catch (error) {
    console.error("[fees] Couldn't load fee terms:", error);
    return null;
  }
});
/** The store's payout bank account. open: payments are switched on. Null if it can't be loaded. */
export const getPayoutAccount = cache(async () => {
  try {
    return await apiFetch<{ open: boolean; account: PayoutAccount | null }>("/wallet/bank");
  } catch (error) {
    console.error("[payouts] Couldn't load the bank account:", error);
    return null;
  }
});
/** What the store has earned, as on the Earnings page. Null if it can't be loaded. */
export const getEarnings = cache(async () => {
  try {
    return (await apiFetch<{ totals: EarningsTotals }>("/wallet/totals")).totals;
  } catch (error) {
    console.error("[earnings] Couldn't load the totals:", error);
    return null;
  }
});
/** The last 30 days, for the first look at the dashboard home. Null if they can't be loaded. */
export const getInsights = cache(async () => {
  try {
    return (await apiFetch<{ insights: Insights }>("/wallet/insights")).insights;
  } catch (error) {
    console.error("[insights] Couldn't load the sales figures:", error);
    return null;
  }
});
/** The creator's Pro plan, or null if it can't be loaded. */
export const getProPlan = cache(async () => {
  try {
    return await apiFetch<ProPlan>("/pro");
  } catch (error) {
    console.error("[pro] Couldn't load the plan:", error);
    return null;
  }
});
/** Whether this creator can work on courses. While it can't be loaded, say yes: the API checks every change. */
export const getTeaching = cache(async (): Promise<Teaching> => {
  const pro = await getProPlan();
  return pro ? { allowed: pro.courses.allowed, until: pro.courses.closeAt } : { allowed: true, until: null };
});
/** The Academy's own courses, Pro creators' courses, and the creators' ones this person has started. welcome: they're opening it for the first time. */
export const getAcademy = cache(() => apiFetch<{ welcome: boolean; courses: AcademyCourse[]; creators: CreatorCourse[]; started: (CreatorCourse & { done: number })[] }>("/academy"));
export const coursePath = (course: string) => `/dashboard/academy/${course}`;
export const lessonPath = (course: string, lesson: string) => `/dashboard/academy/${course}/${lesson}`;
export const getMyProducts = cache(async () => (await apiFetch<{ products: ProductSummary[] }>("/products")).products);

export function initials(name: string | null | undefined, email: string): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0]![0]! + words[words.length - 1]![0]!).toUpperCase();
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return email.slice(0, 2).toUpperCase();
}
