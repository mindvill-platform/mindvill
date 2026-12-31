import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}. See server/.env.example.`);
  // Values still holding a placeholder from .env.example, like <project-ref> or <region>
  if (/<[^>]+>/.test(value)) {
    throw new Error(
      `${name} in server/.env still contains a placeholder (${value.match(/<[^>]+>/)![0]}). ` +
        "Paste the real value from your Supabase dashboard. See server/.env.example.",
    );
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  // The client's URL(s) allowed by CORS. Comma-separated for more than one,
  // e.g. "https://mindvill.com,https://www.mindvill.com".
  clientUrls: (process.env.CLIENT_URL ?? "http://localhost:3000")
    .split(",")
    .map((url) => url.trim().replace(/\/+$/, ""))
    .filter(Boolean),
  databaseUrl: required("DATABASE_URL"),
  supabaseUrl: required("SUPABASE_URL").replace(/\/+$/, ""),
  // Only for older Supabase projects that sign tokens with a shared secret (HS256).
  // Leave empty for projects using JWT signing keys; tokens are then checked against the JWKS.
  supabaseJwtSecret: process.env.SUPABASE_JWT_SECRET || undefined,
  // Server-only key for Supabase Storage (secret key, or the legacy service_role key).
  // Optional at startup so the rest of the API runs without it; uploads need it.
  supabaseSecretKey: process.env.SUPABASE_SECRET_KEY || undefined,
  // The same long random value as on the website: proves that a request comes from it
  internalApiKey: process.env.INTERNAL_API_KEY?.trim() || undefined,
  // Where buyers' links point (download pages, library). Defaults to the first CLIENT_URL.
  siteUrl: (process.env.SITE_URL || (process.env.CLIENT_URL ?? "http://localhost:3000").split(",")[0]!)
    .trim()
    .replace(/\/+$/, ""),
  // Brand values (Addendum A §2): configuration, not code, so they can change without a release.
  brandName: process.env.BRAND_NAME || "Mindvill",
  supportEmail: process.env.SUPPORT_EMAIL || "support@mindvill.com",
  // Payments. Without a key, only free products can be ordered. PAYSTACK_WEBHOOK_SECRET (whsec_…)
  // switches webhooks to Paystack's newer signature; leave it out until their dashboard gives you one.
  paystackSecretKey: process.env.PAYSTACK_SECRET_KEY?.trim() || undefined,
  paystackWebhookSecret: process.env.PAYSTACK_WEBHOOK_SECRET?.trim() || undefined,
  paystackUrl: (!process.env.VERCEL && process.env.PAYSTACK_URL) || "https://api.paystack.co",
  isProduction: process.env.VERCEL_ENV === "production",
  // AI product builder (OpenAI). Without a key the builder stays closed.
  openaiApiKey: process.env.OPENAI_API_KEY?.trim() || undefined,
  builderModel: process.env.BUILDER_MODEL?.trim() || "gpt-6.1-terra",
  openaiUrl: (!process.env.VERCEL && process.env.OPENAI_URL) || "https://api.openai.com/v1",
  // Emails (receipts) go through Resend. Without a key, emails are logged instead of sent,
  // and sellers share the download link themselves (WhatsApp, copy link).
  resendApiKey: process.env.RESEND_API_KEY || undefined,
  emailFrom: process.env.EMAIL_FROM || `${process.env.BRAND_NAME || "Mindvill"} <receipts@mindvill.com>`,
  // Proves that a call to /cron comes from Vercel's daily schedule, which sends it by itself
  cronSecret: process.env.CRON_SECRET?.trim() || undefined,
  // Downloads allowed per order in 24 hours, so a leaked link can't be shared widely.
  maxDownloadsPerDay: Number(process.env.MAX_DOWNLOADS_PER_DAY ?? 30),
  // Largest product file in MB. Supabase's Free plan caps uploads at 50 MB.
  maxProductFileMb: Number(process.env.MAX_PRODUCT_FILE_MB ?? 50),
};
