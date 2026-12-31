import { createHash, timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { env } from "../env.js";
import { HttpError } from "../lib/errors.js";
import { communityJobs } from "../services/notices.js";
import { sendProReminders } from "../services/reminders.js";

// Jobs that Vercel runs on a schedule (vercel.json). It sends CRON_SECRET as a bearer token.
export const cronRouter = Router();

const sha = (v: string) => createHash("sha256").update(v).digest();

cronRouter.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (!env.cronSecret) {
    console.warn("[cron] CRON_SECRET isn't set, so the job didn't run. See DEPLOY.md.");
    throw new HttpError(503, "Scheduled jobs are off", "cron_off");
  }
  if (!timingSafeEqual(sha(req.headers.authorization ?? ""), sha(`Bearer ${env.cronSecret}`))) throw new HttpError(401, "Not allowed", "unauthorized");
  next();
});

cronRouter.get("/pro-reminders", async (_req, res) => {
  const result = await sendProReminders();
  console.info(`[cron] Pro reminders: ${result.sent} sent, ${result.failed} failed`);
  await communityJobs();
  res.json(result);
});

// Event reminders, and emails that didn't go the first time. Visits to a community run this too, so it only
// needs a schedule (every 5 to 10 minutes) for the reminder an hour before an event to be on time.
cronRouter.get("/community", async (_req, res) => {
  res.json(await communityJobs());
});
