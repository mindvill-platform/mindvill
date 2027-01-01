import "server-only";
import { refresh } from "next/cache";
import { ApiError } from "./api";
import { getCurrentUser } from "./auth";

export type Done<T = unknown> = { ok: true; data: T };
export type Failed = { ok: false; error: string; code: string; fields: Record<string, string[]> };
export type Result<T = unknown> = Done<T> | Failed;

/**
 * Runs a change for the signed-in user and tells the page how it went, in words it can show.
 * The page then loads again with what's new, unless `quiet`.
 */
export async function attempt<T>(work: () => Promise<T>, { quiet = false } = {}): Promise<Result<T>> {
  await getCurrentUser();
  let data: T;
  try {
    data = await work();
  } catch (error) {
    if (!(error instanceof ApiError)) {
      console.error(error);
      return { ok: false, error: "Something went wrong. Please try again.", code: "error", fields: {} };
    }
    const first = Object.values(error.fieldErrors)[0]?.[0];
    return { ok: false, error: first ?? error.message, code: error.code, fields: error.fieldErrors };
  }
  if (!quiet) refresh();
  return { ok: true, data };
}
