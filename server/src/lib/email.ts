import { env } from "../env.js";

export type Email = { to: string; subject: string; html: string; text: string; replyTo?: string | undefined; headers?: Record<string, string> };

/**
 * Sends an email through Resend. Returns false (never throws) when it can't, so a failed
 * email never undoes an order: the buyer's access is already saved.
 */
export async function sendEmail(email: Email): Promise<boolean> {
  if (!env.resendApiKey) {
    console.info(`[email] RESEND_API_KEY not set, so not sent. To: ${email.to} | ${email.subject}\n${email.text}`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.resendApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.emailFrom,
        to: [email.to],
        subject: email.subject,
        html: email.html,
        text: email.text,
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error(`[email] Resend answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
      return false;
    }
    return true;
  } catch (error) {
    console.error(`[email] Couldn't reach Resend: ${error instanceof Error ? error.message : error}`);
    return false;
  }
}

/**
 * Sends many emails with Resend's batch endpoint (up to 100 a call), so an import of 500
 * customers doesn't run into the per-second limit. Returns how many were accepted.
 */
export async function sendEmails(emails: Email[]): Promise<number> {
  if (!emails.length) return 0;
  if (!env.resendApiKey) {
    for (const e of emails) console.info(`[email] RESEND_API_KEY not set, so not sent. To: ${e.to} | ${e.subject}`);
    return 0;
  }
  let sent = 0;
  for (let i = 0; i < emails.length; i += 100) {
    const chunk = emails.slice(i, i + 100);
    try {
      const res = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.resendApiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(
          chunk.map((e) => ({
            from: env.emailFrom, to: [e.to], subject: e.subject, html: e.html, text: e.text,
            ...(e.replyTo ? { reply_to: e.replyTo } : {}), ...(e.headers ? { headers: e.headers } : {}),
          })),
        ),
        signal: AbortSignal.timeout(20_000),
      });
      if (res.ok) sent += chunk.length;
      else console.error(`[email] Resend batch answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
    } catch (error) {
      console.error(`[email] Couldn't reach Resend: ${error instanceof Error ? error.message : error}`);
    }
  }
  return sent;
}

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** A plain message as HTML, with its web addresses made into links */
export function plainHtml(text: string) {
  const html = escapeHtml(text).replace(/https?:\/\/[^\s<]+[^\s<.,)]/g, (url) => `<a href="${url}" style="color:#315cff">${url}</a>`);
  return `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5">${html.replace(/\n/g, "<br>")}</div>`;
}

export function formatNaira(kobo: number) {
  return `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: kobo % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}
