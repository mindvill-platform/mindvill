"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import type { Result } from "./act";

/** For buttons that change something: runs the action, says when it's busy, and keeps what went wrong to show. */
export function useAct() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  function run<T>(work: () => Promise<Result<T>>, then?: (data: T) => void) {
    setError(null);
    setFields({});
    start(async () => {
      try {
        const result = await work();
        if (result.ok) return then?.(result.data);
        setError(result.error);
        setFields(result.fields);
      } catch (e) {
        unstable_rethrow(e); // a redirect
        setError("That didn’t go through. Check your connection and try again.");
      }
    });
  }
  return { pending, error, setError, fields, run };
}
