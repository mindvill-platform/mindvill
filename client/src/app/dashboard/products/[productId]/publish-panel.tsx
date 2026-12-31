"use client";

import { useState, useTransition } from "react";
import type { ProductStatus } from "@/lib/api";
import { deleteProductAction, setStatusAction } from "../actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type Props = { productId: string; status: ProductStatus; problems: string[]; note?: string };

export function PublishPanel({ productId, status, problems, note = "People can see and buy this." }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const published = status === "published";

  function setStatus(next: "draft" | "published") {
    setError(null);
    startTransition(async () => {
      const res = await setStatusAction(productId, next);
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <div className="space-y-3">
      {error && <Alert>{error}</Alert>}
      {published ? (
        <>
          <p className="text-sm text-neutral-600">{note}</p>
          <Button variant="secondary" disabled={pending} onClick={() => setStatus("draft")}>
            {pending ? "Unpublishing…" : "Unpublish"}
          </Button>
        </>
      ) : (
        <>
          {problems.length > 0 ? (
            <ul className="space-y-1 text-sm text-neutral-600">
              {problems.map((p) => (
                <li key={p}>• {p}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-neutral-600">Ready to go. Publishing makes it visible on your store.</p>
          )}
          <Button disabled={pending || problems.length > 0} onClick={() => setStatus("published")}>
            {pending ? "Publishing…" : "Publish"}
          </Button>
        </>
      )}
    </div>
  );
}

export function DeleteProductButton({ productId, title }: { productId: string; title: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      {error && <Alert>{error}</Alert>}
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(`Delete "${title}" and its files? This can't be undone.`)) return;
          startTransition(async () => {
            const res = await deleteProductAction(productId);
            if (res && !res.ok) setError(res.error);
          });
        }}
        className="text-sm font-medium text-red-600 hover:underline disabled:opacity-50"
      >
        {pending ? "Deleting…" : "Delete product"}
      </button>
    </div>
  );
}
