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
| `SITE_URL` | Optional. Where buyers' download links point, e.g. `https://mindvill.com`. Defaults to the first `CLIENT_URL` |
| `RESEND_API_KEY` | Optional. Sends buyers their download email through Resend. Without it, emails are logged and sellers share links on WhatsApp |
| `EMAIL_FROM` | With Resend: a sender on a verified domain, e.g. `Mindvill <receipts@mindvill.com>` |
| `BRAND_NAME` | Optional. Brand name in emails. Default `Mindvill` |
| `SUPPORT_EMAIL` | Optional. Support address shown in buyer emails. Default `support@mindvill.com` |
| `MAX_DOWNLOADS_PER_DAY` | Optional, default 30 per order |

Leave out `PORT` and `DIRECT_URL`: Vercel picks the port, and migrations still run locally.

## Good to know

- Files never pass through the server: the browser uploads straight to Supabase Storage with
  a signed link, so Vercel's 4.5 MB request limit doesn't affect product files.
- Client preview deployments have their own URLs. Add one to `CLIENT_URL` if you want it to call
  the production API.
