"use client";

import { useState, type FormEvent } from "react";
import { leaveAction, saveMeAction } from "@/app/community/actions";
import { Confirm } from "@/components/ui/sheet";
import type { Me } from "@/lib/community";
import { card, input, primary, problem } from "@/lib/looks";
import { useAct } from "@/lib/use-act";
import { EmailChoices } from "./email-choices";

export function MySettings({ slug, me, community }: { slug: string; me: Me; community: { name: string; free: boolean } }) {
  const before = { name: me.name, emails: { emailReplies: me.emailReplies, emailAnnouncements: me.emailAnnouncements, emailEvents: me.emailEvents } };
  const [name, setName] = useState(before.name);
  const [emails, setEmails] = useState(before.emails);
  const [saved, setSaved] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { pending, error, setError, run } = useAct();
  const changed = JSON.stringify({ name, emails }) !== JSON.stringify(before);
  return (
    <>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); run(() => saveMeAction(slug, { name, ...emails }), () => setSaved(true)); }} className={`${card} mt-5 p-5 sm:p-6`}>
        <label className="flex flex-col gap-1.5 font-semibold">Your name here
          <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoComplete="name" className={`${input} font-normal`} />
          <span className="block text-sm font-normal text-dust">Members see your name, your posts and when you joined. They never see your email or phone number.</span>
        </label>
        <h2 className="mt-6 font-semibold">Emails you want</h2>
        <EmailChoices value={emails} onChange={setEmails} disabled={pending} />
        {error && !leaving && <p role="alert" className={`${problem} mb-3`}>{error}</p>}
        <div className="flex items-center gap-3"><button type="submit" disabled={pending || !changed} className={primary}>{pending ? "Saving…" : "Save"}</button>{saved && !changed && <p role="status" className="text-sm font-semibold text-leaf">Saved</p>}</div>
      </form>
      {me.role !== "owner" && <button type="button" onClick={() => setLeaving(true)} className="mt-6 text-sm font-semibold text-clay hover:underline">Leave this community</button>}
      {leaving && <Confirm title={`Leave ${community.name}?`} text={community.free ? "Your posts stay. You can join again whenever you like." : "Your posts stay. Leaving doesn’t refund what you paid."} action="Leave" pending={pending} error={error} onYes={() => run(() => leaveAction(slug))} onClose={() => { setError(null); setLeaving(false); }} />}
    </>
  );
}
