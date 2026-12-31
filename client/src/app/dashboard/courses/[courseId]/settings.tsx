"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Confirm } from "@/components/ui/sheet";
import { nairaToKobo } from "@/lib/money";
import { card, primary, problem, small } from "@/lib/looks";
import { useAct } from "@/lib/use-act";
import { removeCoverAction } from "../../products/actions";
import { AccessPicker, type AccessOptions } from "../access-picker";
import { deleteCourseAction, saveDetailsAction, saveRulesAction, setCourseStatusAction, type Rules } from "../actions";
import { CoverField, coverProblem } from "../cover-field";
import { DetailsFields } from "../details-fields";
import { uploadCover } from "../upload-cover";

const Card = ({ title, children }: { title: string; children: ReactNode }) => <section className={`${card} p-5 sm:p-6`}><h2 className="mb-4 text-lg font-semibold">{title}</h2>{children}</section>;

/** The save button wakes up once there's something to save, and says when it's done */
function Save({ changed, saved, pending, error }: { changed: boolean; saved: boolean; pending: boolean; error: string | null }) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <button type="submit" disabled={pending || !changed} className={primary}>{pending ? "Saving…" : "Save"}</button>
      {error ? <p role="alert" className="text-sm text-clay">{error}</p> : saved && !changed && <p role="status" className="text-sm font-semibold text-leaf">Saved</p>}
    </div>
  );
}

export function CoverCard({ id, url }: { id: string; url: string | null }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function pick(file: File) {
    const wrong = coverProblem(file);
    setError(wrong);
    if (wrong) return;
    setBusy("Uploading…");
    setError(await uploadCover(id, file, (p) => setBusy(`${Math.round(p * 100)}%`)).catch(() => "That didn’t go through. Check your connection and try again."));
    setBusy(null);
  }
  async function remove() {
    const done = await removeCoverAction(id);
    setError(done.ok ? null : done.error);
  }
  return (
    <Card title="Cover">
      <div className="max-w-md">
        <CoverField url={url} onPick={pick} busy={busy}>
          {error && <p role="alert" className={`${problem} mt-3`}>{error}</p>}
          {url && !busy && <button type="button" onClick={remove} className="mt-2 text-sm font-medium text-dust hover:text-clay">Remove the cover</button>}
        </CoverField>
      </div>
    </Card>
  );
}

export function DetailsCard({ id, title, description }: { id: string; title: string; description: string }) {
  const [details, setDetails] = useState({ title, description });
  const [saved, setSaved] = useState(false);
  const { pending, error, fields, run } = useAct();
  const changed = details.title.trim() !== title || details.description.trim() !== description;
  return (
    <Card title="Details">
      <form noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); run(() => saveDetailsAction(id, details), () => setSaved(true)); }}>
        <DetailsFields value={details} onChange={setDetails} errors={fields} />
        <Save changed={changed} saved={saved} pending={pending} error={Object.keys(fields).length ? null : error} />
      </form>
    </Card>
  );
}

/** Only what the choice uses: a price left over from before doesn't count as a change to a free course */
function matters({ access, price, level, days, productId }: Rules) {
  const detail = { purchase: nairaToKobo(price) ?? price, level, time: days, product: productId, open: null, members: null, private: null }[access];
  return `${access} ${detail}`;
}

export function AccessCard({ id, rules: before, options }: { id: string; rules: Rules; options: AccessOptions }) {
  const [rules, setRules] = useState(before);
  const [saved, setSaved] = useState(false);
  const { pending, error, fields, run } = useAct();
  const changed = matters(rules) !== matters(before);
  return (
    <Card title="Who can open it?">
      <form noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); run(() => saveRulesAction(id, rules), () => setSaved(true)); }}>
        <AccessPicker value={rules} onChange={setRules} options={options} errors={fields} />
        <Save changed={changed} saved={saved} pending={pending} error={Object.keys(fields).length ? null : error} />
        <p className="mt-3 text-sm text-dust">Changing this never takes the course from someone who bought it or already started it.</p>
      </form>
    </Card>
  );
}

export function DangerCard({ id, title, live, students }: { id: string; title: string; live: boolean; students: number }) {
  const [asking, setAsking] = useState(false);
  const { pending, error, setError, run } = useAct();
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-sand pt-6">
      {live && <button type="button" disabled={pending} onClick={() => run(() => setCourseStatusAction(id, "draft"))} className={small}>{pending && !asking ? "One moment…" : "Unpublish"}</button>}
      <button type="button" disabled={pending} onClick={() => setAsking(true)} className="h-9 px-2 text-sm font-semibold text-clay hover:underline">Delete course</button>
      {error && !asking && <p role="alert" className="text-sm text-clay">{error}</p>}
      {asking && (
        <Confirm title={`Delete “${title}”?`} text={students ? `${students} ${students === 1 ? "person has" : "people have"} started this course, and would lose it.` : "The course goes for good, with its pages and files."}
          action="Delete course" pending={pending} error={error} onYes={() => run(() => deleteCourseAction(id))} onClose={() => { setError(null); setAsking(false); }} />
      )}
    </div>
  );
}
