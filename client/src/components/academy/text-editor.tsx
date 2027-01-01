"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { BulbIcon, LinkIcon, ListIcon } from "@/components/dashboard/icons";
import { fromHtml, tidyText } from "@/lib/tidy-text";

const tool = "grid h-9 min-w-9 place-items-center rounded-lg px-2.5 text-sm font-semibold text-ink/80 hover:bg-sand/70 hover:text-ink";

/**
 * Writes the lesson format with buttons, so nobody has to know it. What's pasted from a document
 * keeps its headings, lists, bold and links. Typing goes through the browser's own editing, so undo works.
 */
export function TextEditor({ label, value, onChange }: { label: string; value: string; onChange: (text: string) => void }) {
  const box = useRef<HTMLTextAreaElement>(null);

  function insert(text: string, from: number, to: number, select?: [number, number]) {
    const el = box.current!;
    el.focus();
    el.setSelectionRange(from, to);
    // execCommand is the only way to change a text box that undo understands
    if (!document.execCommand("insertText", false, text)) {
      el.setRangeText(text, from, to, "end");
      onChange(el.value);
    }
    if (select) el.setSelectionRange(select[0], select[1]);
  }

  /** Puts something at the start of every line that's selected, or takes it off again */
  function lines(prefix: (n: number) => string, own: RegExp) {
    const { selectionStart, selectionEnd } = box.current!;
    const from = value.lastIndexOf("\n", selectionStart - 1) + 1;
    const end = value.indexOf("\n", selectionEnd);
    const to = end < 0 ? value.length : end;
    const chosen = value.slice(from, to).split("\n");
    const off = chosen.every((l) => own.test(l));
    const text = chosen.map((l, i) => (off ? l.replace(own, "") : prefix(i) + l.replace(/^(#{1,3} |- |\d+\. )/, ""))).join("\n");
    insert(text, from, to, [from + text.length, from + text.length]);
  }

  function around(before: string, after: string, sample: string) {
    const { selectionStart: from, selectionEnd: to } = box.current!;
    const chosen = value.slice(from, to) || sample;
    insert(before + chosen + after, from, to, [from + before.length, from + before.length + chosen.length]);
  }

  function block(start: string, sample: string) {
    const at = box.current!.selectionEnd;
    const gap = !value.slice(0, at).trim() ? "" : value.slice(0, at).endsWith("\n\n") ? "" : value.slice(0, at).endsWith("\n") ? "\n" : "\n\n";
    const from = at + gap.length + start.length;
    insert(`${gap}${start}${sample}\n\n`, at, at, [from, from + sample.length]);
  }

  function link() {
    const { selectionStart: from, selectionEnd: to } = box.current!;
    const words = value.slice(from, to) || "the words to press";
    insert(`[${words}](https://)`, from, to, [from + words.length + 3 + 8, from + words.length + 3 + 8]);
  }

  function paste(e: ClipboardEvent<HTMLTextAreaElement>) {
    const plain = e.clipboardData.getData("text/plain");
    const html = e.clipboardData.getData("text/html");
    const text = (html && fromHtml(html)) || tidyText(plain);
    if (!text || text === plain) return; // nothing to tidy
    e.preventDefault();
    insert(text, e.currentTarget.selectionStart, e.currentTarget.selectionEnd);
  }

  /** Enter carries a list on, and an empty item ends it */
  function keys(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
      e.preventDefault();
      return around("**", "**", "bold words");
    }
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    const { selectionStart: at, selectionEnd } = e.currentTarget;
    const from = value.lastIndexOf("\n", at - 1) + 1;
    const item = value.slice(from, at).match(/^(- |(\d+)\. )(.*)$/);
    if (at !== selectionEnd || !item) return;
    e.preventDefault();
    if (!item[3]!.trim()) return insert("\n", from, at);
    insert(`\n${item[2] ? `${Number(item[2]) + 1}. ` : "- "}`, at, at);
  }

  return (
    <div className="overflow-hidden rounded-xl border border-sand bg-white focus-within:outline-2 focus-within:outline-accent">
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap gap-0.5 border-b border-sand bg-sand/20 p-1.5">
        <button type="button" className={tool} onClick={() => lines(() => "## ", /^#{1,3} /)}>Heading</button>
        <button type="button" className={`${tool} font-bold`} onClick={() => around("**", "**", "bold words")} aria-label="Bold">B</button>
        <button type="button" className={tool} onClick={() => lines(() => "- ", /^- /)} aria-label="Bulleted list"><ListIcon width={18} height={18} /></button>
        <button type="button" className={tool} onClick={() => lines((n) => `${n + 1}. `, /^\d+\. /)} aria-label="Numbered list">1.</button>
        <button type="button" className={tool} onClick={link} aria-label="Link"><LinkIcon width={18} height={18} /></button>
        <span aria-hidden="true" className="mx-1 my-1.5 w-px bg-sand" />
        <button type="button" className={`${tool} grid-flow-col gap-1.5`} onClick={() => block("Tip: ", "a helpful tip")}><BulbIcon width={17} height={17} /> Tip</button>
        <button type="button" className={tool} onClick={() => block("Example: ", "show how it looks in real life")}>Example</button>
        <button type="button" className={tool} onClick={() => block("Try it: ", "something small to do now")}>Try it</button>
      </div>
      <textarea ref={box} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} onPaste={paste} onKeyDown={keys} rows={16} maxLength={50000}
        placeholder={"Write the way you’d explain it to a friend.\n\nYou can also paste from Word, Google Docs or WhatsApp."}
        className="block w-full resize-y bg-transparent p-4 text-base leading-relaxed outline-none placeholder:text-dust/70" />
    </div>
  );
}
