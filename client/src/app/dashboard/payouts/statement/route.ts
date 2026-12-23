import { NextResponse, type NextRequest } from "next/server";
import { apiFetch, ApiError } from "@/lib/api";

/** GET /dashboard/payouts/statement?from=2026-01-01&to=2026-01-31: the settlement statement as a CSV download */
export async function GET(request: NextRequest) {
  const from = request.nextUrl.searchParams.get("from") ?? "";
  const to = request.nextUrl.searchParams.get("to") ?? "";
  const back = new URL("/dashboard/payouts", request.nextUrl.origin);
  try {
    const { csv, fileName } = await apiFetch<{ csv: string; fileName: string }>(
      `/wallet/statement?${new URLSearchParams({ from, to })}`,
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName.replace(/[^\w.-]/g, "_")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent("/dashboard/payouts")}`, request.nextUrl.origin), 303);
    }
    back.searchParams.set("error", error instanceof ApiError && error.status === 400 ? "dates" : "failed");
    if (!(error instanceof ApiError)) console.error("Statement failed:", error);
    return NextResponse.redirect(back, 303);
  }
}
