import { env } from "../env.js";

export type Email = { to: string; subject: string; html: string; text: string; replyTo?: string | undefined };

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

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function formatNaira(kobo: number) {
  return `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: kobo % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}
