import { desc, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { legalAcceptances } from "../db/schema.js";
import type { AuthUser } from "../middleware/auth.js";
import { HttpError } from "../lib/errors.js";
import { LEGAL_VERSIONS, SIGNUP_DOCUMENTS, type LegalDocument } from "../lib/legal.js";
import { getOrCreateProfile } from "./profiles.js";

type RequestInfo = { ipHash: string | null; userAgent: string | null };

/** The latest version of each document this user has accepted */
async function acceptedVersions(userId: string): Promise<Map<string, { version: string; acceptedAt: Date }>> {
  const rows = await db
    .select({ document: legalAcceptances.document, version: legalAcceptances.version, acceptedAt: legalAcceptances.acceptedAt })
    .from(legalAcceptances)
    .where(eq(legalAcceptances.userId, userId))
    .orderBy(desc(legalAcceptances.acceptedAt));
  const latest = new Map<string, { version: string; acceptedAt: Date }>();
  for (const row of rows) if (!latest.has(row.document)) latest.set(row.document, row);
  return latest;
}

const pendingFrom = (latest: Map<string, { version: string }>) =>
  SIGNUP_DOCUMENTS.filter((doc) => latest.get(doc)?.version !== LEGAL_VERSIONS[doc]);

/**
 * Which documents the creator still has to accept. The signup form records the versions the
 * person ticked in their Supabase account; the first time they come in, that becomes the
 * acceptance record, dated when they ticked it.
 */
export async function legalStatus(auth: AuthUser, info: RequestInfo) {
  const profile = await getOrCreateProfile(auth);
  let latest = await acceptedVersions(auth.id);

  const fromSignup = auth.signupLegal;
  if (latest.size === 0 && fromSignup) {
    const at = new Date(fromSignup.at);
    const docs = SIGNUP_DOCUMENTS.filter((doc) => fromSignup.versions[doc] === LEGAL_VERSIONS[doc]);
    // A date in the future, or one that doesn't parse, isn't a real record of when they ticked it
    if (docs.length && !Number.isNaN(at.getTime()) && at.getTime() <= Date.now() + 60_000) {
      await db.insert(legalAcceptances).values(
        docs.map((document) => ({
          userId: auth.id, email: profile.email, document, version: LEGAL_VERSIONS[document],
          context: "signup" as const, acceptedAt: at, ipHash: info.ipHash, userAgent: info.userAgent,
        })),
      );
      latest = await acceptedVersions(auth.id);
    }
  }

  return {
    pending: pendingFrom(latest).map((document) => ({ document, version: LEGAL_VERSIONS[document] })),
    // A first acceptance (no record at all) or a new version of something accepted before
    firstTime: SIGNUP_DOCUMENTS.every((doc) => !latest.has(doc)),
    accepted: [...latest].map(([document, row]) => ({ document, version: row.version, acceptedAt: row.acceptedAt })),
  };
}

/** Records the creator's acceptance of the versions they were shown, which must be the current ones. */
export async function acceptLegal(auth: AuthUser, documents: { document: LegalDocument; version: string }[], info: RequestInfo) {
  const profile = await getOrCreateProfile(auth);
  const stale = documents.filter((d) => LEGAL_VERSIONS[d.document] !== d.version);
  if (stale.length) {
    throw new HttpError(409, "These terms have just been updated. Reload the page to read the new version.", "legal_version_changed");
  }
  const latest = await acceptedVersions(auth.id);
  const fresh = documents.filter((d) => latest.get(d.document)?.version !== d.version);
  if (fresh.length) {
    await db.insert(legalAcceptances).values(
      fresh.map((d) => ({
        userId: auth.id, email: profile.email, document: d.document, version: d.version,
        context: latest.size === 0 ? ("signup" as const) : ("update" as const),
        ipHash: info.ipHash, userAgent: info.userAgent,
      })),
    );
  }
  return legalStatus(auth, info);
}

/** Refuses with 403 unless the creator has accepted the current terms and privacy policy. */
export async function requireCurrentTerms(auth: AuthUser, info: RequestInfo) {
  if ((await legalStatus(auth, info)).pending.length) {
    throw new HttpError(403, "Accept the terms of service and privacy policy first", "terms_not_accepted");
  }
}

/** For the admin panel: everything this person has accepted, newest first */
export async function acceptanceHistory(userId: string) {
  return db
    .select({
      document: legalAcceptances.document, version: legalAcceptances.version,
      context: legalAcceptances.context, acceptedAt: legalAcceptances.acceptedAt,
    })
    .from(legalAcceptances)
    .where(eq(legalAcceptances.userId, userId))
    .orderBy(desc(legalAcceptances.acceptedAt))
    .limit(50);
}
