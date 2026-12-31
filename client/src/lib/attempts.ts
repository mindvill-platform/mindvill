import "server-only";
import { clientIpHeader } from "./client-ip";

type Action = "login" | "signup" | "magic-link" | "reset";

async function post(path: string, body: object): Promise<Response | null> {
  const url = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!url) return null;
  try {
    const res = await fetch(`${url}/attempts${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await clientIpHeader()) },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) return res;
    console.error(`[limits] /attempts${path} answered ${res.status}. If it's 403, INTERNAL_API_KEY differs between the website and the API.`);
  } catch (error) {
    console.error("[limits] Couldn't reach the API:", error);
  }
  return null;
}

/** What to tell someone who has tried too often, or null to go ahead. If the API can't say, they go ahead. */
export async function tooManyTries(action: Action, email: string): Promise<string | null> {
  const answer = (await (await post("", { action, email }))?.json().catch(() => null)) as { wait?: number } | null | undefined;
  if (!answer?.wait) return null;
  const minutes = Math.ceil(answer.wait / 60);
  const when = `Please try again in ${minutes === 1 ? "a minute" : `${minutes} minutes`}`;
  if (action === "login") return `Too many tries. ${when}, or use “Email me a link”.`;
  return `We've had a lot of requests for this. ${when}. If you're waiting for an email, check your spam folder too.`;
}

/** Their password was right, so their earlier wrong tries are forgotten */
export async function loggedIn(email: string) {
  await post("/logged-in", { email });
}
