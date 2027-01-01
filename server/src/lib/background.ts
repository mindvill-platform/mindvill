import { waitUntil } from "@vercel/functions";

/** Carries on with something after the reply has gone. Vercel would otherwise freeze the server first. */
export function inBackground(name: string, job: () => Promise<unknown>) {
  waitUntil(job().catch((error) => console.error(`[background] ${name} failed:`, error)));
}
