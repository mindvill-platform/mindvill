import { env } from "../env.js";
import { escapeHtml, sendEmail } from "./email.js";

/** A payment problem a person has to look at: in the server log, and by email to the support address. */
export async function alertTeam(subject: string, text: string) {
  console.error(`[payments] ${subject}: ${text}`);
  await sendEmail({ to: env.supportEmail, subject: `[Payments] ${subject}`, text, html: `<p>${escapeHtml(text)}</p>` });
}
