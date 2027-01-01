"use client";

import { useState, type FormEvent } from "react";
import { joinAction } from "@/app/community/actions";
import { input, primary, problem } from "@/lib/looks";
import { useAct } from "@/lib/use-act";

export function JoinForm({ slug, name: start }: { slug: string; name: string }) {
  const [name, setName] = useState(start);
  const { pending, error, run } = useAct();
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); run(() => joinAction(slug, name)); }} className="mt-4 space-y-3">
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" aria-label="Your name" placeholder="Your name" className={input} />
      {error && <p role="alert" className={problem}>{error}</p>}
      <button type="submit" disabled={pending || name.trim().length < 2} className={`${primary} w-full`}>{pending ? "Joining…" : "Join the community"}</button>
    </form>
  );
}
