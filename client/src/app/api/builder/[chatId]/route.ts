import type { NextRequest } from "next/server";
import { apiRaw } from "@/lib/api";
import { passOn, unreachable } from "@/lib/pass-on";

/** GET /api/builder/<chat>: the chat as it stands, for a page that lost its connection */
export async function GET(_request: NextRequest, { params }: RouteContext<"/api/builder/[chatId]">) {
  return apiRaw(`/builder/chats/${encodeURIComponent((await params).chatId)}`).then(passOn, unreachable);
}
