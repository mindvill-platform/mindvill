"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { card, primary, problem } from "@/lib/looks";
import { useAct } from "@/lib/use-act";
import { AccessPicker, startingRules, type AccessOptions } from "../access-picker";
import { createCourseAction } from "../actions";
import { CoverField, coverProblem } from "../cover-field";
import { DetailsFields, type Details } from "../details-fields";
import { uploadCover } from "../upload-cover";

export function NewCourseForm({ options }: { options: AccessOptions }) {
  const router = useRouter();
  const [details, setDetails] = useState<Details>({ title: "", description: "" });
  const [rules, setRules] = useState(startingRules);
  const [cover, setCover] = useState<{ file: File; url: string } | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const { pending, error, setError, fields, run } = useAct();
  useEffect(() => () => { if (cover) URL.revokeObjectURL(cover.url); }, [cover]);

  function pick(file: File) {
    const wrong = coverProblem(file);
    setError(wrong);
    if (!wrong) setCover({ file, url: URL.createObjectURL(file) });
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    run(() => createCourseAction(details, rules), async ({ id }) => {
      let coverFailed = false;
      if (cover) {
        setSending("Adding the cover…");
        coverFailed = (await uploadCover(id, cover.file, (p) => setSending(`Adding the cover… ${Math.round(p * 100)}%`))) !== null;
      }
      setSending("Opening your course…");
      router.push(`/dashboard/courses/${id}${coverFailed ? "?cover=failed" : ""}`);
    });
  }
  const busy = pending || sending !== null;
  return (
    <form onSubmit={submit} noValidate className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.1fr] lg:items-start">
      <div className={`${card} space-y-5 p-5 sm:p-6`}>
        <CoverField url={cover?.url ?? null} onPick={pick} disabled={busy} />
        <DetailsFields value={details} onChange={setDetails} errors={fields} disabled={busy} />
      </div>
      <div className={`${card} p-5 sm:p-6`}>
        <h2 className="mb-4 text-lg font-semibold">Who can open it?</h2>
        <AccessPicker value={rules} onChange={setRules} options={options} errors={fields} />
      </div>
      <div className="space-y-3 lg:col-span-2">
        {error && <p role="alert" className={problem}>{error}</p>}
        <button type="submit" disabled={busy} className={`${primary} h-12 px-7 text-base`}>{sending ?? (pending ? "Creating…" : "Add course")}</button>
      </div>
    </form>
  );
}
