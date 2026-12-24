import type { NextRequest } from "next/server";
import { apiRaw } from "@/lib/api";
import { passOn, unreachable } from "@/lib/pass-on";

// The browser's side of the AI builder. The API writes the answer; this passes it on as it arrives,
// with the creator's sign-in added.
export const maxDuration = 300;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const missing = () => Response.json({ error: { code: "not_found", message: "We couldn't find that" } }, { status: 404 });

/** POST /api/builder/<chat>/messages, /run or /stop */
export async function POST(request: NextRequest, { params }: RouteContext<"/api/builder/[chatId]/[action]">) {
  const { chatId, action } = await params;
  if (!UUID.test(chatId) || !["messages", "run", "stop"].includes(action)) return missing();
  const body = action === "messages" ? await request.text() : undefined;
  return apiRaw(`/builder/chats/${chatId}/${action}`, { method: "POST", ...(body === undefined ? {} : { body }) }).then(passOn, unreachable);
}

/** GET /api/builder/<chat>/pdf */
export async function GET(_request: NextRequest, { params }: RouteContext<"/api/builder/[chatId]/[action]">) {
  const { chatId, action } = await params;
  if (!UUID.test(chatId) || action !== "pdf") return missing();
  return apiRaw(`/builder/chats/${chatId}/pdf`).then(passOn, unreachable);
}
