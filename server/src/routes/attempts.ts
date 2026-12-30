import { Router } from "express";
import { z } from "zod";
import { HttpError } from "../lib/errors.js";
import { fromWebsite, ipHash } from "../lib/legal.js";
import { ACTIONS, loggedIn, tryAction } from "../services/rate-limits.js";

/**
 * Asked by the website before it signs someone in, signs them up or sends them an email. Nobody is
 * signed in yet, so only the website may ask: anyone else could use up a stranger's tries.
 */
export const attemptsRouter = Router();
attemptsRouter.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (!fromWebsite(req)) throw new HttpError(403, "Only the website can ask this", "forbidden");
  next();
});

const who = z.object({ email: z.email().max(320).toLowerCase() });

// POST /attempts: { action, email } → { wait }: seconds until it can be tried again, 0 for go ahead
attemptsRouter.post("/", async (req, res) => {
  const { action, email } = who.extend({ action: z.enum(ACTIONS) }).parse(req.body ?? {});
  res.json({ wait: await tryAction(action, email, ipHash(req)) });
});

// POST /attempts/logged-in: { email }: the password was right
attemptsRouter.post("/logged-in", async (req, res) => {
  const { email } = who.parse(req.body ?? {});
  await loggedIn(email, ipHash(req));
  res.status(204).end();
});
