# Account emails

Supabase sends these: confirm signup, login link, password reset, email change. The files here are
the source; Supabase holds a copy, so after changing one, paste it in again.
Receipts and support emails are sent by the server (`server/src/lib/email.ts`), also through Resend.

## Addresses

| Address | Used for |
| --- | --- |
| `support@mindvill.com` | A real inbox people read. Shown on the site and in every email |
| `noreply@mindvill.com` | Sends the account emails. Needs no inbox |
| `receipts@mindvill.com` | Sends receipts and support replies (`EMAIL_FROM`). Needs no inbox |

## Setting it up

1. **Inbox:** the domain's DNS is at Namecheap, whose free email forwarding is on (checked 2026-12-24).
   Either forward `support@` to an inbox there (Domain List → Manage → Redirect Email), or create a real
   mailbox with an email host such as Zoho Mail and swap the MX records. Swapping them stops the
   forwarding, so recreate any addresses it handles first.
2. **Resend:** add the domain `mindvill.com`, add its DNS records, wait for "Verified", then make an API key.
   Keep one SPF record on the root domain; Resend's records go on their own names and don't replace the inbox's.
3. **Vercel**, API project: set `RESEND_API_KEY` and `EMAIL_FROM` (`Mindvill <receipts@mindvill.com>`), then redeploy.
4. **Supabase**, Authentication → SMTP settings, turn on custom SMTP:
   sender `noreply@mindvill.com`, name `Mindvill`, host `smtp.resend.com`, port `465`, username `resend`, password = a Resend API key.
5. **Supabase**, Authentication → Rate limits: raise emails per hour (30 by default) above the signups you expect.
6. **Supabase**, Authentication → URL configuration: Site URL `https://www.mindvill.com` with no slash at the end. The links are built from it.
7. **Supabase**, Authentication → Email templates: paste each file.

| Template | Subject | File |
| --- | --- | --- |
| Confirm signup | Confirm your email for Mindvill | `confirm-signup.html` |
| Magic link | Your Mindvill login link | `magic-link.html` |
| Reset password | Reset your Mindvill password | `reset-password.html` |
| Change email address | Confirm your new email for Mindvill | `change-email.html` |

Merge and deploy the site before pasting the templates: `/auth/confirm` must know `redirect_to`.
