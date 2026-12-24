// Legal documents (Addendum A §12). The wording is in src/content/legal, one file per document.
//
// To publish new wording from the lawyer: replace the text in that file, set `draft: false`,
// and give the document a new version here AND in server/src/lib/legal.ts (the API checks
// that the version someone accepted is the current one). Signed-in creators are asked to
// accept a new version of the terms or privacy policy the next time they open the dashboard.

export const LEGAL_VERSIONS = {
  terms: "2026-12-22",
  privacy: "2026-12-22",
  refunds: "2026-12-24",
  prohibited: "2026-12-22",
  verification: "2026-12-22",
  cookies: "2026-12-22",
} as const;

export type LegalKey = keyof typeof LEGAL_VERSIONS;

/** Accepted at signup (the refund and prohibited-products policies are part of the terms) */
export const SIGNUP_DOCUMENTS: LegalKey[] = ["terms", "privacy"];

/**
 * A paragraph, a bulleted list or a highlighted note. Text can hold [links](/legal/privacy),
 * **bold**, and the tokens {brand}, {support} and {operator}, which are filled in from brand.ts.
 */
export type Block = string | { list: string[] } | { note: string };
export type LegalSection = { id: string; heading: string; blocks: Block[] };
export type LegalDoc = {
  key: LegalKey;
  title: string;
  /** For the footer and the index */
  short: string;
  /** One or two sentences in plain words, shown at the top */
  summary: string;
  /** Shows a banner saying the wording is waiting for legal review */
  draft: boolean;
  sections: LegalSection[];
};

export const legalPath = (key: LegalKey) => `/legal/${key}`;

export const legalDate = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "long", year: "numeric" });
export const versionDate = (key: LegalKey) => legalDate.format(new Date(`${LEGAL_VERSIONS[key]}T12:00:00+01:00`));
