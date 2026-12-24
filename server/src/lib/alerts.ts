import { env } from "../env.js";
import { escapeHtml, sendEmail } from "./email.js";

/** A problem a person has to look at: in the server log, and by email to the support address. */
export async function alertTeam(subject: string, text: string, area = "Payments") {
  console.error(`[${area.toLowerCase()}] ${subject}: ${text}`);
  await sendEmail({ to: env.supportEmail, subject: `[${area}] ${subject}`, text, html: `<p>${escapeHtml(text)}</p>` });
}
