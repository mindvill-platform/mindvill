import { Router, type Response } from "express";
import { z } from "zod";
import { HttpError } from "../lib/errors.js";
import { ipHash, userAgent } from "../lib/legal.js";
import { getAuth, requireAuth } from "../middleware/auth.js";
import type { BuilderChat } from "../db/schema.js";
import {
  MAX_MESSAGE, builderHome, chatDetail, chatPdf, chatToProduct, claimChat, createChat, deleteChat, runChat, stopChat, type BuilderEvent,
} from "../services/builder.js";
import { AI_LIMITS, slowDown } from "../services/rate-limits.js";
import { requireCurrentTerms } from "../services/legal.js";
import { getOrCreateProfile } from "../services/profiles.js";

export const builderRouter = Router();
builderRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
}, requireAuth);

const said = z.object({ text: z.string().trim().min(1, "Type a message first").max(MAX_MESSAGE, `Use ${MAX_MESSAGE.toLocaleString("en")} characters or fewer`) });
const chatId = (value: string | undefined) => {
  const id = z.uuid().safeParse(value);
  if (!id.success) throw new HttpError(404, "We couldn't find that chat", "not_found");
  return id.data;
};

/** Sends the answer as it's written, one JSON object per line. If the reader leaves, writing carries on. */
async function streamAnswer(res: Response, chat: BuilderChat) {
  res.status(200).set({ "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" });
  res.flushHeaders();
  res.on("error", () => {});
  const emit = (event: BuilderEvent) => {
    if (!res.writableEnded && !res.destroyed) res.write(`${JSON.stringify(event)}\n`);
  };
  try {
    await runChat(chat, emit);
  } catch (error) {
    console.error("[builder]", error);
    emit({ t: "error", code: "error", message: "Something went wrong. Your work is saved. Try again." });
  }
  res.end();
}

// GET /builder → { allowed, open, usedPercent, resetsAt, today, paused, lastMonth, chats }
builderRouter.get("/", async (req, res) => {
  res.json(await builderHome(getAuth(req).id));
});

// POST /builder/chats: { text } → { id }. Then POST /builder/chats/:id/run writes the answer.
builderRouter.post("/chats", async (req, res) => {
  const auth = getAuth(req);
  const { text } = said.parse(req.body ?? {});
  await slowDown(auth.id, AI_LIMITS.message);
  await requireCurrentTerms(auth, { ipHash: ipHash(req), userAgent: userAgent(req) });
  await getOrCreateProfile(auth);
  res.status(201).json(await createChat(auth.id, text));
});

builderRouter.get("/chats/:id", async (req, res) => {
  res.json(await chatDetail(getAuth(req).id, chatId(req.params.id)));
});

builderRouter.delete("/chats/:id", async (req, res) => {
  await deleteChat(getAuth(req).id, chatId(req.params.id));
  res.status(204).end();
});

// POST /builder/chats/:id/messages: { text } → the answer, streamed
builderRouter.post("/chats/:id/messages", async (req, res) => {
  const { text } = said.parse(req.body ?? {});
  await slowDown(getAuth(req).id, AI_LIMITS.message);
  await streamAnswer(res, await claimChat(getAuth(req).id, chatId(req.params.id), text));
});

// POST /builder/chats/:id/run → the answer it still owes, streamed
builderRouter.post("/chats/:id/run", async (req, res) => {
  await slowDown(getAuth(req).id, AI_LIMITS.run);
  await streamAnswer(res, await claimChat(getAuth(req).id, chatId(req.params.id)));
});

builderRouter.post("/chats/:id/stop", async (req, res) => {
  await stopChat(getAuth(req).id, chatId(req.params.id));
  res.status(204).end();
});

builderRouter.get("/chats/:id/pdf", async (req, res) => {
  await slowDown(getAuth(req).id, AI_LIMITS.pdf);
  const { bytes, fileName } = await chatPdf(getAuth(req).id, chatId(req.params.id));
  res.set({ "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${fileName}"` }).send(bytes);
});

// POST /builder/chats/:id/product → { productId, created }: into the store as a draft
builderRouter.post("/chats/:id/product", async (req, res) => {
  const result = await chatToProduct(getAuth(req).id, chatId(req.params.id));
  res.status(result.created ? 201 : 200).json(result);
});
