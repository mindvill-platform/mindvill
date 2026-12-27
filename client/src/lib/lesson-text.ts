// The simple format lessons are written in. An empty line starts a new block:
//   ## Heading          - bullet list         1. numbered list
//   Example: … / Tip: … / Try it: …           a highlighted box (every line until the next empty one)
//   **bold**, [link text](https://… or /dashboard/…)
export type LessonBlock =
  | { type: "heading"; text: string }
  | { type: "text"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "box"; kind: "example" | "tip" | "try"; lines: string[] };

const BOXES = { "example:": "example", "tip:": "tip", "try it:": "try" } as const;

export function parseLesson(body: string): LessonBlock[] {
  const blocks: LessonBlock[] = [];
  for (const chunk of body.replace(/\r/g, "").split(/\n\s*\n/)) {
    const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    const box = Object.entries(BOXES).find(([label]) => lines[0]!.toLowerCase().startsWith(label));
    if (box) {
      const first = lines[0]!.slice(box[0].length).trim();
      blocks.push({ type: "box", kind: box[1], lines: [first, ...lines.slice(1)].filter(Boolean) });
      continue;
    }
    // Headings, lists and text can follow each other without an empty line between them
    for (const line of lines) {
      const last = blocks.at(-1);
      const item = line.match(/^(-|\d+[.)])\s+(.*)$/);
      if (/^#{1,3}\s/.test(line)) blocks.push({ type: "heading", text: line.replace(/^#+\s+/, "") });
      else if (item) {
        const ordered = item[1] !== "-";
        if (line !== lines[0] && last?.type === "list" && last.ordered === ordered) last.items.push(item[2]!);
        else blocks.push({ type: "list", ordered, items: [item[2]!] });
      } else if (line !== lines[0] && last?.type === "text") last.text += ` ${line}`;
      else blocks.push({ type: "text", text: line });
    }
  }
  return blocks;
}

/** Links go to our own pages or a secure site; anything else (javascript:, say) stays plain text. */
export const safeHref = (href: string) => (/^https:\/\//i.test(href) || /^\/(?![/\\])/.test(href) ? href : null);
