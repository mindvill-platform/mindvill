import { getCurrentUser } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { brand } from "@/lib/brand";
import { versionDate, type LegalKey } from "@/lib/legal";
import { LEGAL_DOCS } from "@/content/legal";
import { TermsGateForm } from "./terms-gate-form";

type Status = { pending: { document: LegalKey; version: string }[]; firstTime: boolean };

/**
 * Asks the creator to accept the terms and privacy policy before using the dashboard:
 * once after signing up with Google (the email form records it at signup), and again
 * whenever a new version is published (Addendum A §12).
 */
export async function TermsGate() {
  await getCurrentUser();
  // If the check itself fails, don't lock the creator out: the API still refuses to open a store without it
  const status = await apiFetch<Status>("/legal/status").catch(() => null);
  if (!status?.pending.length) return null;
  const docs = status.pending.map((p) => LEGAL_DOCS[p.document]).filter(Boolean);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <div role="dialog" aria-modal="true" aria-labelledby="terms-gate-title" className="w-full max-w-lg rounded-t-[2rem] bg-paper p-6 shadow-2xl sm:rounded-[2rem] sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-dust">{status.firstTime ? `Welcome to ${brand.name}` : "We've updated our terms"}</p>
        <h2 id="terms-gate-title" className="font-display mt-2 text-3xl font-medium leading-tight">
          {status.firstTime ? "One last step before you start" : "Please review the new version"}
        </h2>
        <p className="mt-3 text-sm text-dust">
          {status.firstTime
            ? "To sell or buy on the platform, please read and accept these. They're written in plain words."
            : "We changed the documents below. Read what's new, then accept to carry on."}
        </p>
        <ul className="mt-5 divide-y divide-sand rounded-2xl border border-sand bg-cream/50">
          {docs.map((d) => (
            <li key={d.key}>
              <a href={`/legal/${d.key}`} target="_blank" rel="noopener" className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-cream">
                <span>
                  <span className="block font-semibold">{d.title}</span>
                  <span className="text-xs text-dust">Version of {versionDate(d.key)}</span>
                </span>
                <span aria-hidden="true" className="text-accent">↗</span>
              </a>
            </li>
          ))}
        </ul>
        <TermsGateForm />
      </div>
    </div>
  );
}
