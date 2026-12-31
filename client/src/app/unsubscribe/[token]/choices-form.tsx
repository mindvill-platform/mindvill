"use client";

import { useState, useTransition } from "react";
import { EmailChoices, type Choices } from "@/components/community/email-choices";
import { primary, secondary } from "@/lib/looks";
import { saveEmailsAction } from "./actions";

const NONE: Choices = { emailReplies: false, emailAnnouncements: false, emailEvents: false };

export function ChoicesForm({ token, choices }: { token: string; choices: Choices }) {
  const [value, setValue] = useState(choices);
  const [state, setState] = useState<"saved" | "failed" | null>(null);
  const [pending, start] = useTransition();
  const save = (next: Choices) => { setValue(next); start(async () => setState((await saveEmailsAction(token, next).catch(() => false)) ? "saved" : "failed")); };
  return (
    <div className="mt-4">
      <EmailChoices value={value} disabled={pending} onChange={(v) => { setState(null); setValue(v); }} />
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => save(value)} className={primary}>{pending ? "Saving…" : "Save"}</button>
        <button type="button" disabled={pending} onClick={() => save(NONE)} className={secondary}>Stop all of them</button>
      </div>
      {state === "saved" && <p role="status" className="mt-4 font-semibold text-leaf">{Object.values(value).some(Boolean) ? "Saved." : "Done. We won’t email you about this community."}</p>}
      {state === "failed" && <p role="alert" className="mt-4 text-clay">That didn’t save. Please try again.</p>}
    </div>
  );
}
