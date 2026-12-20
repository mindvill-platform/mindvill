import { NextResponse, type NextRequest } from "next/server";
import { createDownload, DeliveryError } from "@/lib/delivery";

/**
 * GET /download/<token>/files/<fileId>: asks the API for a 2-minute link and sends the browser there.
 * A plain link, so it works on any phone browser, including WhatsApp's in-app one.
 */
export async function GET(request: NextRequest, { params }: RouteContext<"/download/[token]/files/[fileId]">) {
  const { token, fileId } = await params;
  const back = new URL(`/download/${encodeURIComponent(token)}`, request.nextUrl.origin);
  try {
    const url = await createDownload(token, fileId);
    const res = NextResponse.redirect(url, 303);
    res.headers.set("Cache-Control", "private, no-store");
    res.headers.set("Referrer-Policy", "no-referrer");
    return res;
  } catch (error) {
    const code = error instanceof DeliveryError ? error.code : "error";
    if (!(error instanceof DeliveryError)) console.error("Download failed:", error);
    back.searchParams.set("error", code === "download_limit" || code === "not_found" ? code : "failed");
    return NextResponse.redirect(back, 303);
  }
}
