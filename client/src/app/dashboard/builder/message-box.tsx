"use client";

import type { ReactNode, RefObject } from "react";
import { ArrowIcon } from "@/components/dashboard/icons";

type Props = {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  /** Written now: the send button stops it instead */
  onStop?: () => void;
  stopping?: boolean;
  disabled?: boolean;
  box?: RefObject<HTMLTextAreaElement | null>;
  /** Buttons under the text, and a panel that opens above them. Without any, the send button sits beside the text. */
  tools?: ReactNode;
  panel?: ReactNode;
};

/** Where the creator types. Goes inside a form: sending submits it. */
export function MessageBox({ value, onChange, label, placeholder, onStop, stopping, disabled, box, tools, panel }: Props) {
  const button = "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-snow hover:opacity-85 disabled:opacity-30 dark:bg-brand";
  const send = onStop ? (
    <button type="button" onClick={onStop} disabled={stopping} aria-label="Stop" title="Stop" className={button}><span className="h-3.5 w-3.5 rounded-[3px] bg-current" /></button>
  ) : (
    <button type="submit" disabled={disabled || !value.trim()} aria-label="Send" title="Send" className={button}><ArrowIcon className="-rotate-90" strokeWidth={2.2} /></button>
  );
  return (
    <div className={`${tools ? "" : "flex items-end gap-2"} rounded-[1.6rem] border border-sand bg-paper p-2.5 shadow-[0_14px_44px_-28px_rgba(0,0,0,.45)] transition-[border-color,box-shadow] focus-within:border-accent/50 focus-within:shadow-[0_18px_60px_-28px_rgba(49,92,255,.5)]`}>
      <textarea
        ref={box}
        name="text"
        value={value}
        readOnly={disabled}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // On a phone, Enter is a new line and the button sends
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia("(pointer: fine)").matches) {
            e.preventDefault();
            if (value.trim() && !disabled && !onStop) e.currentTarget.form?.requestSubmit();
          }
        }}
        rows={1}
        maxLength={4000}
        aria-label={label}
        placeholder={placeholder}
        className="field-sizing-content block max-h-44 min-h-10 w-full resize-none bg-transparent px-2.5 py-2 text-base outline-none placeholder:text-dust"
      />
      {panel}
      {tools ? <div className="mt-1 flex items-center gap-2">{tools}<span className="ml-auto" />{send}</div> : send}
    </div>
  );
}
