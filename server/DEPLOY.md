# Deploying the server on Vercel

The API runs on Vercel as its own project, next to the client project.
Vercel detects Express and serves the app exported from `src/app.ts` as a function.
Locally nothing changes: `npm run dev` still starts a normal server on `PORT`.

## One-time setup

1. In Vercel, **Add New → Project** and import `mindvill-platform/mindvill` again.
2. Set **Root Directory** to `server`. The framework preset should show **Express**.
3. Add the environment variables below (Production, and Preview if you use it).
4. Deploy, then open `https://<server-domain>/health`. It should return `{"status":"ok"}`.
5. In the **client** project, set `NEXT_PUBLIC_API_URL` to the server's URL and redeploy the client.

## Environment variables

| Name | Value |
|---|---|
| `DATABASE_URL` | Supabase **transaction pooler** URL (port 6543), as in `.env.example` |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `SUPABASE_SECRET_KEY` | Supabase secret key (needed for uploads and downloads) |
| `SUPABASE_JWT_SECRET` | Only for projects still on the legacy JWT secret |
| `CLIENT_URL` | The client's URL(s) for CORS, comma-separated, no trailing slash, e.g. `https://mindvill.com,https://www.mindvill.com` |
| `MAX_PRODUCT_FILE_MB` | Optional, default 50 |
| `INTERNAL_API_KEY` | A long random value (`openssl rand -hex 32`), **the same in the website's project and this one**. Without it, per-visitor limits can be dodged by faking an address, and anyone can use up the login tries of an email they know. Add it to the website first and redeploy it, then add it here and redeploy |
| `SITE_URL` | Optional. Where buyers' download links point, e.g. `https://mindvill.com`. Defaults to the first `CLIENT_URL` |
| `PAYSTACK_SECRET_KEY` | Production: the **live** key (`sk_live_…`). A test key in Production keeps paid checkout closed on purpose |
| `PAYSTACK_WEBHOOK_SECRET` | Only if Paystack gives you a webhook signing secret (`whsec_…`) |
| `OPENAI_API_KEY` | Opens the AI product builder for Pro creators. See below |
| `RESEND_API_KEY` | Optional. Sends buyers their download email through Resend. Without it, emails are logged and sellers share links on WhatsApp |
| `EMAIL_FROM` | With Resend: a sender on a verified domain, e.g. `Mindvill <receipts@mindvill.com>` |
| `CRON_SECRET` | A long random value (`openssl rand -hex 32`). Turns on the daily emails that tell creators their Pro plan is ending |
| `BRAND_NAME` | Optional. Brand name in emails. Default `Mindvill` |
| `SUPPORT_EMAIL` | Optional. Support address shown in buyer emails. Default `support@mindvill.com` |
| `MAX_DOWNLOADS_PER_DAY` | Optional, default 30 per order |

Leave out `PORT` and `DIRECT_URL`: Vercel picks the port, and migrations still run locally.

## Payments (Paystack)

1. In Paystack, **Settings → API Keys & Webhooks**, set the live **Webhook URL** to `https://<server-domain>/webhooks/paystack`.
2. Add `PAYSTACK_SECRET_KEY` to this project's Production variables and redeploy.
3. Each creator adds their bank account on their Earnings page. Paid products can be bought once that's done; free ones always can.

A test payment made against the production database is recorded like a real one (marked `paystack-test`). Refund it in
Paystack's test dashboard afterwards. Paystack can't reach a webhook on your laptop: locally, a payment is confirmed when
the browser returns from Paystack, and a refund isn't picked up.

## AI product builder

1. Sign in at [platform.openai.com](https://platform.openai.com) and add credit under Billing. A ChatGPT or Codex
   subscription is separate and doesn't pay for this.
2. Under Limits, set a **monthly spend limit** and turn on **Enforce a hard limit**. It's the backstop if anything here
   goes wrong.
3. Create an API key, add it as `OPENAI_API_KEY` to this project's Production variables and redeploy.
4. The admin panel sets how much AI each Pro creator can use, in US cents (Settings → AI product builder): the most in
   a day, and the most in each month of Pro. At the daily limit the builder pauses for that creator until midnight in
   Lagos. The answer being written when a limit is reached is finished first, so it can go over by a few cents.
   Set the monthly limit to 0 to close the builder. The overview shows what it has cost so far this month.
5. To use another model, set `BUILDER_MODEL` and make sure its price is in `src/lib/openai.ts`: the limits depend on it.

An answer can take minutes, so requests to `/builder` stream and run up to Vercel's 300-second limit. A longer job is
split over several requests, and every finished section is saved on the way. Without a key the builder stays closed.

## Emails about Pro ending

`vercel.json` calls `/cron/pro-reminders` once a day at about 9am in Lagos. Vercel sends `CRON_SECRET` with the call, and
without that variable the job refuses to run. It also needs `RESEND_API_KEY`: until emails can be sent, nothing is
marked as sent, and creators still see the same dates in their dashboard. The emails go out only while Pro is on sale.

A creator hears from us 3 days before Pro ends and on the day it ends. If they have courses or a community, they also
hear 3 days before those close and when they do, which is 7 days after Pro ends (`GRACE_DAYS` in `src/services/teaching.ts`).

## Community emails and event reminders

The same two variables cover these: replies, announcements, and reminders a day and an hour before an event. Visits to a
community send whatever is due, and so does the daily job. For the one-hour reminder to be on time in a quiet
community, call `GET /cron/community` with `Authorization: Bearer <CRON_SECRET>` every 5 to 10 minutes from any
scheduler. Vercel's Hobby plan only allows daily jobs, so don't add it to `vercel.json` there: the deploy would fail.

## Good to know

- Files never pass through the server: the browser uploads straight to Supabase Storage with
  a signed link, so Vercel's 4.5 MB request limit doesn't affect product files.
- Client preview deployments have their own URLs. Add one to `CLIENT_URL` if you want it to call
  the production API.

## Admin panel

The admin panel lives at `/admin` on the site. Only accounts with the admin role can open it; everyone else sees "page not found".
The role can't be given through the website or the API. Give it from your computer, in `server/`:

```bash
npm run admin:grant -- you@example.com           # make an admin (log in to the site once first)
npm run admin:grant -- you@example.com --revoke  # take it away
npm run admin:grant -- --list                    # who is an admin
```

It uses `DATABASE_URL` from `server/.env`, the same database as production. Every admin action is saved in the audit log with who, when and why.
