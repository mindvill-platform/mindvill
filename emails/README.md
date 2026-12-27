# Account emails

Supabase sends these: confirm signup, login link, password reset, email change, password changed. The files here
are the source; Supabase holds a copy, so after changing one, paste it in again.
Receipts and support emails are sent by the server (`server/src/lib/email.ts`), also through Resend.

**Until step 4 is done, Supabase only emails members of the Supabase project's team.** Everyone else who signs up,
asks for a login link or resets a password gets nothing.

## Addresses

| Address | Used for |
| --- | --- |
| `support@mindvill.com` | A real inbox people read (Zoho Mail). Shown on the site and in every email |
| `noreply@mindvill.com` | Sends the account emails. Needs no inbox |
| `receipts@mindvill.com` | Sends receipts and support replies (`EMAIL_FROM`). Needs no inbox |

## Setting it up

1. **Zoho Mail** (reading and answering mail): add the domain, verify it, and make `support@mindvill.com`.
2. **Resend** (sending from the platform): add the domain `mindvill.com`, then make an API key once it says "Verified".
   Leave open and click tracking off: it rewrites the links and breaks them.
3. **Namecheap**, Advanced DNS: add the records Zoho and Resend show. Mail Settings must be **Custom MX**, and holds both:
   Zoho's three on host `@`, Resend's one on host `send`. Changing from Email Forwarding stops the forwarding, and its
   SPF record on `@` is replaced by Zoho's. Keep one SPF record per host.
4. **Supabase**, Authentication → Email → SMTP settings, turn on custom SMTP: sender `noreply@mindvill.com`,
   name `Mindvill`, host `smtp.resend.com`, port `465`, username `resend`, password = a Resend API key.
5. **Supabase**, Authentication → URL Configuration: Site URL `https://www.mindvill.com` with no slash at the end
   (the links are built from it). Redirect URLs: `https://www.mindvill.com/**` and `http://localhost:3000/**`.
6. **Supabase**, Authentication → Email → Templates: paste each file.
7. **Supabase**, Authentication → Rate Limits: custom SMTP starts at 30 emails an hour. Raise it above the signups you expect.
8. **Vercel**, API project: set `RESEND_API_KEY` and `EMAIL_FROM` (`Mindvill <receipts@mindvill.com>`), then redeploy.

| Template | Subject | File |
| --- | --- | --- |
| Confirm sign up | Confirm your email for Mindvill | `confirm-signup.html` |
| Magic link or OTP | Your Mindvill login link | `magic-link.html` |
| Reset password | Reset your Mindvill password | `reset-password.html` |
| Change email address | Confirm your new email for Mindvill | `change-email.html` |
| Password changed (a security notification: turn it on) | Your Mindvill password was changed | `password-changed.html` |

Merge and deploy the site before pasting the templates. Their links open `/auth/confirm`, and the logo is
`client/public/email-logo.png` on the live site.
