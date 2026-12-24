// The product the AI builder writes: a document made of sections in simple markdown.
// client/src/lib/document.ts is the same file, so the preview on screen and the PDF agree. Change both.

export type DocKind = "guide" | "workbook" | "checklist" | "planner" | "templates";
export type DocTheme = "forest" | "navy" | "clay" | "plum";
export type DocSection = { title: string; summary: string; body: string };
export type ProductDoc = {
  title: string;
  subtitle: string;
  kind: DocKind;
  theme: DocTheme;
  sections: DocSection[];
  /** How it will be sold. price is in kobo. */
  listing: { title: string; description: string; price: number } | null;
};

export const THEMES: Record<DocTheme, { main: string; tint: string; accent: string }> = {
  forest: { main: "#0f3a2b", tint: "#e9f1ec", accent: "#e0a43a" },
  navy: { main: "#0c2444", tint: "#e7eef8", accent: "#5fa8e6" },
  clay: { main: "#8f3b1f", tint: "#f8ece6", accent: "#f0b27a" },
  plum: { main: "#4a1d4f", tint: "#f3eaf5", accent: "#e39ac1" },
};

export type Run = { text: string; bold?: boolean; italic?: boolean; link?: string };
export type Block =
  | { type: "heading"; level: 2 | 3; runs: Run[] }
  | { type: "text"; runs: Run[] }
  | { type: "list"; style: "bullet" | "number" | "check"; start: number; items: Run[][] }
  | { type: "tip"; paragraphs: Run[][] }
  | { type: "copy"; text: string }
  | { type: "table"; rows: Run[][][] }
  | { type: "lines"; count: number };

const INLINE = /\*\*(.+?)\*\*|(?<![\w*])\*(?!\s)([^*]+?)(?<!\s)\*(?![\w*])|(?<![\w_])_(?!\s)([^_]+?)(?<!\s)_(?![\w_])|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;

/** **bold**, *italic*, `code` (shown as plain text) and [links](https://…) */
export function inline(text: string): Run[] {
  const runs: Run[] = [];
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > at) runs.push({ text: text.slice(at, m.index) });
    if (m[1] !== undefined) runs.push({ text: m[1].replace(/(^|\s)\*(\S[^*]*)\*/g, "$1$2"), bold: true });
    else if (m[2] !== undefined || m[3] !== undefined) runs.push({ text: (m[2] ?? m[3])!, italic: true });
    else if (m[4] !== undefined) runs.push({ text: m[4] });
    else runs.push({ text: m[5]!, link: m[6]! });
    at = m.index + m[0].length;
  }
  if (at < text.length) runs.push({ text: text.slice(at) });
  return runs;
}

const CHECK = /^\s*(?:[-*+]\s+)?(?:\[[ xX]?\]|☐|□)\s+(.*)$/;
const BULLET = /^\s*[-*+•]\s+(.*)$/;
const NUMBER = /^\s*(\d{1,3})[.)]\s+(.*)$/;
const LINE = /^\s*_{3,}\s*$/;
const HEADING = /^\s*(#{1,6})\s+(.*?)\s*#*\s*$/;
const RULE = /^\s*([-*])(\s*\1){2,}\s*$/;
const TABLE = /^\s*\|.*\|\s*$/;

const cells = (line: string) => line.trim().slice(1, -1).split(/(?<!\\)\|/).map((c) => inline(c.trim().replaceAll("\\|", "|")));

/** Splits a section into blocks. Anything it doesn't know becomes ordinary text, never lost. */
export function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  const last = () => blocks.at(-1);
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ type: "text", runs: inline(paragraph.join(" ")) });
    paragraph = [];
  };
  // A list carries on over blank lines, as long as the next line is the same kind of item
  const item = (style: "bullet" | "number" | "check", text: string, start = 1) => {
    flush();
    const previous = last();
    if (previous?.type === "list" && previous.style === style) previous.items.push(inline(text));
    else blocks.push({ type: "list", style, start, items: [inline(text)] });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    let m: RegExpMatchArray | null;
    if (/^\s*```/.test(line)) {
      flush();
      const copy: string[] = [];
      while (++i < lines.length && !/^\s*```/.test(lines[i]!)) copy.push(lines[i]!);
      if (copy.join("").trim()) blocks.push({ type: "copy", text: copy.join("\n").trim() });
    } else if (!line.trim()) flush();
    else if (LINE.test(line)) {
      flush();
      const previous = last();
      if (previous?.type === "lines") previous.count = Math.min(previous.count + 1, 30);
      else blocks.push({ type: "lines", count: 1 });
    } else if (RULE.test(line)) flush();
    else if ((m = line.match(HEADING))) {
      flush();
      blocks.push({ type: "heading", level: m[1]!.length <= 2 ? 2 : 3, runs: inline(m[2]!) });
    } else if (/^\s*>/.test(line)) {
      flush();
      const paragraphs: string[][] = [[]];
      for (; i < lines.length && /^\s*>/.test(lines[i]!); i++) {
        const text = lines[i]!.replace(/^\s*>\s?/, "").trim();
        if (text) paragraphs.at(-1)!.push(text);
        else if (paragraphs.at(-1)!.length) paragraphs.push([]);
      }
      i--;
      const full = paragraphs.filter((p) => p.length).map((p) => inline(p.join(" ")));
      if (full.length) blocks.push({ type: "tip", paragraphs: full });
    } else if (TABLE.test(line)) {
      flush();
      const rows: Run[][][] = [];
      for (; i < lines.length && TABLE.test(lines[i]!); i++) if (!/^[\s|:-]+$/.test(lines[i]!)) rows.push(cells(lines[i]!));
      i--;
      if (rows.length) blocks.push({ type: "table", rows });
    } else if ((m = line.match(CHECK))) item("check", m[1]!);
    else if ((m = line.match(BULLET))) item("bullet", m[1]!);
    else if ((m = line.match(NUMBER))) item("number", m[2]!, Number(m[1]));
    else paragraph.push(line.trim());
  }
  flush();
  return blocks;
}

export const isWritten = (doc: ProductDoc) => doc.sections.length > 0 && doc.sections.every((s) => s.body.trim());
