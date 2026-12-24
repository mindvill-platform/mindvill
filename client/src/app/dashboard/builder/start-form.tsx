"use client";

import { useActionState, useRef, useState } from "react";
import { ArrowIcon } from "@/components/dashboard/icons";
import { startChatAction, type StartState } from "./actions";

const IDEAS = [
  "I don't know what to sell. Help me find an idea",
  "A guide to starting a small chops business in Lagos with ₦50,000",
  "50 WhatsApp messages that help a fashion vendor close sales",
  "A 30-day JAMB Biology study planner",
  "A crochet pattern booklet for complete beginners",
  "A budget workbook for people on a monthly salary",
];

export function StartForm() {
  const [state, action, pending] = useActionState<StartState, FormData>(startChatAction, {});
  const [text, setText] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  return (
    <form action={action}>
      {state.error && <p role="alert" className="mb-3 rounded-2xl bg-clay/10 px-4 py-3 text-sm text-clay">{state.error}</p>}
      <div className="rounded-[1.5rem] border border-sand bg-paper p-3 shadow-[0_10px_30px_-18px_rgba(29,27,23,0.35)] focus-within:border-forest/50">
        <textarea
          ref={box}
          name="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia("(pointer: fine)").matches) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          rows={3}
          maxLength={4000}
          aria-label="What do you want to make?"
          placeholder="I want to make…"
          className="block w-full resize-none bg-transparent px-2 py-1.5 text-base outline-none placeholder:text-dust/70"
        />
        <div className="flex justify-end">
          <button type="submit" disabled={pending || !text.trim()} className="inline-flex h-11 items-center gap-2 rounded-full bg-forest px-5 text-sm font-semibold text-cream hover:bg-forest-soft disabled:opacity-40">
            {pending ? "Starting…" : "Start building"} <ArrowIcon width={16} height={16} />
          </button>
        </div>
      </div>
      <ul aria-label="Ideas to start from" className="mt-4 flex flex-wrap gap-2">
        {IDEAS.map((idea) => (
          <li key={idea}>
            <button
              type="button"
              onClick={() => {
                setText(idea);
                box.current?.focus();
              }}
              className="rounded-full border border-sand bg-paper/60 px-3.5 py-2 text-left text-sm text-ink/80 hover:border-forest/40 hover:text-ink"
            >
              {idea}
            </button>
          </li>
        ))}
      </ul>
    </form>
  );
}
