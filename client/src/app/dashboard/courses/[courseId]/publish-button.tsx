"use client";

import { useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { primary, problem, secondary } from "@/lib/looks";
import { useAct } from "@/lib/use-act";
import { setCourseStatusAction } from "../actions";

/** Publishes, or says what's still missing. Never a dead button. */
export function PublishButton({ id, problems }: { id: string; problems: string[] }) {
  const { pending, error, run } = useAct();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" disabled={pending} onClick={() => (problems.length ? setAsking(true) : run(() => setCourseStatusAction(id, "published")))} className={`${primary} h-9`}>
        {pending ? "Publishing…" : "Publish"}
      </button>
      {error && <p role="alert" className={`${problem} w-full`}>{error}</p>}
      {asking && (
        <Sheet title="Almost ready to publish" onClose={() => setAsking(false)}>
          <p className="text-dust">Finish {problems.length === 1 ? "this" : "these"} first:</p>
          <ul className="mt-3 space-y-2">
            {problems.map((p) => <li key={p} className="flex gap-3 rounded-xl bg-sand/40 p-3"><span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" />{p}</li>)}
          </ul>
          <button type="button" onClick={() => setAsking(false)} className={`${secondary} mt-6`}>Okay</button>
        </Sheet>
      )}
    </>
  );
}
