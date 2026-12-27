import "server-only";
import { brand } from "@/lib/brand";

/** Hands the API's reply to the browser unchanged, streaming if the API streams */
export function passOn(reply: Response) {
  const headers = new Headers({ "Cache-Control": "private, no-store, no-transform", "X-Accel-Buffering": "no" });
  for (const name of ["content-type", "content-disposition"]) {
    const value = reply.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(reply.body, { status: reply.status, headers });
}

export function unreachable(error: unknown) {
  console.error("[api] Couldn't reach the API:", error);
  return Response.json({ error: { code: "api_unreachable", message: `We couldn't reach the ${brand.name} server. Try again in a moment.` } }, { status: 503 });
}
