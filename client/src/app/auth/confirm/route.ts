import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { nextFrom, safeNext } from "@/lib/redirect";

const TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/**
 * Where links from our Supabase email templates (emails/) land. redirect_to is the
 * /auth/callback?next=… address the app gave Supabase; only its next page is used.
 * Unlike /auth/callback, these work even when the email is opened on another device.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(nextFrom(searchParams.get("redirect_to")), type === "recovery" ? "/reset-password" : "/dashboard");

  if (tokenHash && type && TYPES.includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(next, origin));
    console.error("Email link verification failed:", error.code, error.message);
  }

  return NextResponse.redirect(new URL("/login?error=link_invalid", origin));
}
