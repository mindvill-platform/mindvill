import Link from "next/link";
import type { ReactNode } from "react";
import { parseLesson, safeHref } from "@/lib/lesson-text";

function Inline({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g)) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const href = m[2] ? safeHref(m[2]) : null;
    const look = "font-semibold text-accent underline-offset-2 hover:underline";
    if (m[3]) parts.push(<strong key={m.index} className="font-semibold text-ink">{m[3]}</strong>);
    else if (!href) parts.push(m[1]);
    else if (href.startsWith("/")) parts.push(<Link key={m.index} href={href} className={look}>{m[1]}</Link>);
    else parts.push(<a key={m.index} href={href} target="_blank" rel="noreferrer" className={look}>{m[1]}</a>);
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}

const boxes = {
  example: { label: "Example", look: "border-l-4 border-forest bg-forest/5", title: "text-forest" },
  tip: { label: "Tip", look: "border-l-4 border-sand bg-sand/40", title: "text-ink" },
  try: { label: "Try it yourself", look: "border-l-4 border-accent bg-accent/5", title: "text-accent" },
};

/** A lesson's text. Also used for the live preview while the team writes. */
export function LessonBody({ text }: { text: string }) {
  return (
    <div className="space-y-4 break-words text-[1.05rem] leading-relaxed text-ink/85">
      {parseLesson(text).map((b, i) => {
        if (b.type === "heading") return <h2 key={i} className="font-display pt-4 text-2xl font-medium text-ink">{b.text}</h2>;
        if (b.type === "text") return <p key={i}><Inline text={b.text} /></p>;
        if (b.type === "list") {
          const List = b.ordered ? "ol" : "ul";
          return (
            <List key={i} className={`space-y-1.5 pl-6 ${b.ordered ? "list-decimal" : "list-disc"}`}>
              {b.items.map((item, n) => <li key={n}><Inline text={item} /></li>)}
            </List>
          );
        }
        const box = boxes[b.kind];
        return (
          <div key={i} className={`space-y-1.5 rounded-r-2xl p-4 ${box.look}`}>
            <p className={`text-sm font-semibold ${box.title}`}>{box.label}</p>
            {b.lines.map((line, n) => <p key={n}><Inline text={line} /></p>)}
          </div>
        );
      })}
    </div>
  );
}
