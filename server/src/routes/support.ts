import { Router } from "express";
import { z } from "zod";
import { requireAuth, getAuth } from "../middleware/auth.js";
import { HttpError } from "../lib/errors.js";
import { getOrCreateProfile } from "../services/profiles.js";
import { getSetting } from "../services/settings.js";
import {
  addCreatorMessage, createTicket, getMyTicket, listMyTickets, rateMyTicket, resolveMyTicket,
} from "../services/support.js";

// Creators' support tickets. Everything here needs a signed-in user.
export const supportRouter = Router();
supportRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
supportRouter.use(requireAuth);

const messageBody = z
  .string()
  .trim()
  .min(10, "Tell us a bit more (at least 10 characters)")
  .max(5000, "Use 5,000 characters or fewer");

const newTicket = z.object({
  subject: z.string().trim().min(4, "Add a short subject").max(120, "Use 120 characters or fewer"),
  topic: z.enum(["payout", "sale", "product", "account", "other"], "Pick what it's about"),
  body: messageBody,
  orderId: z.uuid().nullable().optional().transform((v) => v ?? null),
});

function ticketId(value: string | undefined) {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw new HttpError(404, "Ticket not found", "not_found");
  return parsed.data;
}

async function creator(req: Express.Request) {
  const profile = await getOrCreateProfile(getAuth(req));
  return { id: profile.id, email: profile.email };
}

// GET /support: the creator's tickets and the response target shown on the support page
supportRouter.get("/", async (req, res) => {
  const { id } = await creator(req);
  res.json({ tickets: await listMyTickets(id), firstResponseHours: await getSetting("support.firstResponseHours") });
});

supportRouter.post("/", async (req, res) => {
  const input = newTicket.parse(req.body ?? {});
  const result = await createTicket(await creator(req), input);
  res.status(201).json(result);
});

supportRouter.get("/:id", async (req, res) => {
  res.json(await getMyTicket(getAuth(req).id, ticketId(req.params.id)));
});

supportRouter.post("/:id/messages", async (req, res) => {
  const { body } = z.object({ body: z.string().trim().min(2, "Write a message").max(5000, "Use 5,000 characters or fewer") }).parse(req.body ?? {});
  res.json(await addCreatorMessage(await creator(req), ticketId(req.params.id), body));
});

supportRouter.post("/:id/resolve", async (req, res) => {
  res.json(await resolveMyTicket(getAuth(req).id, ticketId(req.params.id)));
});

supportRouter.post("/:id/rating", async (req, res) => {
  const { rating } = z.object({ rating: z.number().int().min(1).max(5) }).parse(req.body ?? {});
  res.json(await rateMyTicket(getAuth(req).id, ticketId(req.params.id), rating));
});
