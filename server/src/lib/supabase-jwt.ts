import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify, type JWTPayload } from "jose";
import { env } from "../env.js";

const issuer = `${env.supabaseUrl}/auth/v1`;

// Projects using JWT signing keys (ES256/RS256) publish their public keys here.
// jose caches the keys and refetches them when Supabase rotates them.
const jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));

// Projects still on the legacy JWT secret sign with HS256 instead.
const legacySecret = env.supabaseJwtSecret
  ? new TextEncoder().encode(env.supabaseJwtSecret)
  : undefined;

export type SupabaseClaims = JWTPayload & {
  sub: string;
  email?: string;
  phone?: string;
  role?: string;
  // Set at sign-up (full_name) or by Google (full_name / name)
  user_metadata?: { full_name?: unknown; name?: unknown; [key: string]: unknown };
};

/**
 * Verifies a Supabase access token. Throws if it is invalid, expired or not from our project.
 *
 * The check follows the token's own algorithm, so it works whether the project signs with
 * the legacy secret (HS256) or with signing keys, and during a migration between the two.
 */
export async function verifySupabaseToken(token: string): Promise<SupabaseClaims> {
  const { alg } = decodeProtectedHeader(token);
  const options = { issuer, audience: "authenticated" };

  let payload: JWTPayload;
  if (alg === "HS256") {
    if (!legacySecret) {
      throw new Error(
        "Token is signed with the legacy JWT secret (HS256) but SUPABASE_JWT_SECRET is not set. " +
          "Copy it from Supabase → Project Settings → JWT Keys → Legacy JWT Secret into server/.env.",
      );
    }
    ({ payload } = await jwtVerify(token, legacySecret, { ...options, algorithms: ["HS256"] }));
  } else {
    ({ payload } = await jwtVerify(token, jwks, options));
  }

  if (typeof payload.sub !== "string" || payload.role !== "authenticated") {
    throw new Error("Token is not for a signed-in user");
  }
  return payload as SupabaseClaims;
}
