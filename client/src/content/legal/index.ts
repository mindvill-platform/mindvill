import type { LegalDoc, LegalKey } from "@/lib/legal";
import { terms } from "./terms";
import { privacy } from "./privacy";
import { refunds } from "./refunds";
import { prohibited } from "./prohibited";
import { verification } from "./verification";
import { cookies } from "./cookies";

export const LEGAL_DOCS: Record<LegalKey, LegalDoc> = { terms, privacy, refunds, prohibited, verification, cookies };
export const LEGAL_ORDER: LegalKey[] = ["terms", "privacy", "refunds", "prohibited", "verification", "cookies"];
