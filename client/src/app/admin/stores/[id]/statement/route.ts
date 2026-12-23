import { NextResponse, type NextRequest } from "next/server";
import { apiFetch, ApiError } from "@/lib/api";

/** GET /admin/stores/<id>/statement?from&to: the store's settlement statement (CSV). The API checks the admin role. */
export async function GET(request: NextRequest, { params }: RouteContext<"/admin/stores/[id]/statement">) {
  const { id } = await params;
  const from = request.nextUrl.searchParams.get("from") ?? "";
  const to = request.nextUrl.searchParams.get("to") ?? "";
  try {
    const { csv, fileName } = await apiFetch<{ csv: string; fileName: string }>(
      `/admin/stores/${encodeURIComponent(id)}/statement?${new URLSearchParams({ from, to })}`,
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName.replace(/[^\w.-]/g, "_")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return new NextResponse("Not found", { status: 404 });
    if (error instanceof ApiError && error.status === 400) return new NextResponse("Check the dates: the end can't be before the start, and choose a year or less.", { status: 400 });
    if (!(error instanceof ApiError)) console.error("Statement failed:", error);
    return new NextResponse("The statement couldn't be made. Please try again.", { status: 502 });
  }
}
