"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { AuthError, EmailOtpType } from "@supabase/supabase-js";
import { loggedIn, tooManyTries } from "@/lib/attempts";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/redirect";
import { siteUrl } from "@/lib/site";
import { LEGAL_VERSIONS, SIGNUP_DOCUMENTS } from "@/lib/legal";

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: { email?: string; fullName?: string };
};

// ---------- Validation ----------
const email = z.email("Enter a valid email address").trim().toLowerCase();
const password = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use 72 characters or fewer");

const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password") });
const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  email,
  password,
  accept: z.literal("on", "Tick the box to accept the terms and privacy policy"),
});
const emailSchema = z.object({ email });
const newPasswordSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

// ---------- Helpers ----------
async function siteOrigin() {
  // Supabase only redirects to URLs on its allow list, so a spoofed Origin header can't
  // send users elsewhere. See Authentication → URL Configuration in Supabase.
  const h = await headers();
  return h.get("origin") ?? siteUrl();
}

function callbackUrl(origin: string, next: string) {
  return `${origin}/auth/callback?next=${encodeURIComponent(next)}`;
}

function friendlyError(error: AuthError): string {
  switch (error.code) {
    case "invalid_credentials":
      return "Wrong email or password.";
    case "email_not_confirmed":
      return "Please confirm your email first. Check your inbox for the link we sent.";
    case "user_already_exists":
    case "email_exists":
      return "An account with this email already exists. Try logging in instead.";
    case "weak_password":
      return "That password is too easy to guess. Try a longer one.";
    case "same_password":
      return "Your new password must be different from your old one.";
    case "over_email_send_rate_limit":
      return "We've sent too many emails. Please wait a few minutes and try again.";
    case "over_request_rate_limit":
      return "Too many attempts. Please wait a minute and try again.";
    case "email_address_invalid":
      return "That email address can't be used. Try another one.";
    case "email_address_not_authorized": // Supabase's own email service only writes to the project's team
      console.error("Supabase refused to send an email: custom SMTP isn't set up (see emails/README.md)");
      return "We couldn't send your email. Please try again later.";
    case "signup_disabled":
      return "Sign-ups are closed at the moment.";
  }
  if (error.name === "AuthRetryableFetchError" || error.status === 0) {
    return "We couldn't reach the login service. Check your connection and try again.";
  }
  console.error("Supabase auth error:", error.code, error.message);
  return "Something went wrong. Please try again.";
}

// ---------- Actions ----------
export async function signInWithPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  const values = { email: String(formData.get("email") ?? "") };
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const slow = await tooManyTries("login", parsed.data.email);
  if (slow) return { error: slow, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: friendlyError(error), values };
  await loggedIn(parsed.data.email);

  redirect(safeNext(formData.get("next")));
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signupSchema.safeParse(Object.fromEntries(formData));
  const values = {
    email: String(formData.get("email") ?? ""),
    fullName: String(formData.get("fullName") ?? ""),
  };
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const slow = await tooManyTries("signup", parsed.data.email);
  if (slow) return { error: slow, values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: callbackUrl(await siteOrigin(), safeNext(formData.get("next"))),
      data: {
        full_name: parsed.data.fullName, // the API copies this into the profile
        // The versions they ticked, and when: the API turns this into their acceptance record
        legal_acceptance: {
          versions: Object.fromEntries(SIGNUP_DOCUMENTS.map((doc) => [doc, LEGAL_VERSIONS[doc]])),
          at: new Date().toISOString(),
        },
      },
    },
  });
  if (error) return { error: friendlyError(error), values };

  // If "Confirm email" is switched off in Supabase, the user is signed in straight away.
  if (data.session) redirect(safeNext(formData.get("next")));
  redirect("/check-email?reason=signup");
}

export async function sendMagicLink(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(Object.fromEntries(formData));
  const values = { email: String(formData.get("email") ?? "") };
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const slow = await tooManyTries("magic-link", parsed.data.email);
  if (slow) return { error: slow, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: { emailRedirectTo: callbackUrl(await siteOrigin(), safeNext(formData.get("next"))) },
  });
  if (error) return { error: friendlyError(error), values };

  redirect("/check-email?reason=magic-link");
}

export async function signInWithGoogle(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(await siteOrigin(), safeNext(formData.get("next"))) },
  });
  if (error || !data.url) redirect("/login?error=oauth_failed");
  redirect(data.url);
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(Object.fromEntries(formData));
  const values = { email: String(formData.get("email") ?? "") };
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const slow = await tooManyTries("reset", parsed.data.email);
  if (slow) return { error: slow, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: callbackUrl(await siteOrigin(), "/reset-password"),
  });
  // Only show rate-limit and network errors. Saying "no account with this email"
  // would let anyone check who has an account.
  if (error && (error.code?.startsWith("over_") || error.name === "AuthRetryableFetchError")) {
    return { error: friendlyError(error), values };
  }
  if (error) console.error("Password reset email not sent:", error.code, error.message);

  redirect("/check-email?reason=reset");
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login?error=session_expired");

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: friendlyError(error) };

  redirect("/dashboard");
}

const LINK_TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/** Uses up the one-time link from an email, signs the person in and takes them where they were going. */
export async function confirmEmailLink(_prev: FormState, formData: FormData): Promise<FormState> {
  const type = LINK_TYPES.find((t) => t === formData.get("type"));
  const tokenHash = String(formData.get("tokenHash") ?? "");
  const broken = { error: "This link has expired or was already used. Links work once." };
  if (!type || !tokenHash) return broken;

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error?.name === "AuthRetryableFetchError" || error?.code?.startsWith("over_")) return { error: friendlyError(error) };
  if (error) {
    console.error("Email link verification failed:", error.code, error.message);
    return broken;
  }

  redirect(type === "recovery" ? "/reset-password" : safeNext(formData.get("next")));
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
