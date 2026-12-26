import { Fragment } from "react";

const LINK = /((?:https?:\/\/|wa\.me\/|www\.)[^\s<>"]+)/i;

/** Text a seller wrote, with its web addresses made pressable. Everything else stays plain text. */
export function LinkedText({ text, className = "" }: { text: string; className?: string }) {
  return (
    <p className={`whitespace-pre-line [overflow-wrap:anywhere] ${className}`}>
      {text.split(LINK).map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
        const end = part.match(/[.,;:!?)\]]+$/)?.[0] ?? "";
        const shown = part.slice(0, part.length - end.length);
        return (
          <Fragment key={i}>
            <a href={/^https?:/i.test(shown) ? shown : `https://${shown}`} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-brand underline underline-offset-2">{shown}</a>
            {end}
          </Fragment>
        );
      })}
    </p>
  );
}
