// Turns what people paste (from Word, Google Docs, WhatsApp or ChatGPT) into the format lessons are
// written in: see lib/lesson-text.ts.

const BULLET = /^\s*[•●▪◦‣·–*]\s+/;

/** Plain text: other bullets become "- ", and lines that were meant as separate paragraphs stay separate */
export function tidyText(text: string): string {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ").split("\n").map((l) => l.replace(BULLET, "- ").replace(/^\s*(\d+)[.)]\s+/, "$1. ").trimEnd());
  // No empty lines at all: every line break was a new paragraph
  const packed = lines.filter((l) => l.trim()).length > 1 && !lines.some((l, i) => !l.trim() && i > 0 && i < lines.length - 1);
  const out: string[] = [];
  for (const line of lines) {
    const last = out.at(-1) ?? "";
    const item = /^(- |\d+\. )/;
    if (packed && line.trim() && last.trim() && !(item.test(line) && item.test(last))) out.push("");
    out.push(line);
  }
  return out.join("\n");
}

/** A copied web page or document: keeps headings, lists, bold and links, and drops everything else. Null if there's no such formatting to keep. */
export function fromHtml(html: string): string | null {
  const body = new DOMParser().parseFromString(html, "text/html").body;
  if (!body.querySelector("h1,h2,h3,h4,li,strong,b,a[href]")) return null;
  const blocks: string[] = [];
  const inline = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? "").replace(/\s+/g, " ");
    if (!(node instanceof HTMLElement) || /^(STYLE|SCRIPT|UL|OL)$/.test(node.tagName)) return "";
    if (node.tagName === "BR") return "\n";
    const text = [...node.childNodes].map(inline).join("");
    const inner = text.trim();
    // Google Docs wraps everything in a <b> that isn't bold
    const bold = /^(STRONG|B)$/.test(node.tagName) ? node.style.fontWeight !== "normal" : /^(bold|[6-9]00)$/.test(node.style.fontWeight);
    if (bold && inner && !inner.includes("**") && !inner.includes("\n")) return text.replace(inner, () => `**${inner}**`);
    const href = node.tagName === "A" ? node.getAttribute("href") : null;
    return href && /^https:\/\/[^\s)]+$/i.test(href) && inner && !/[[\]]/.test(inner) ? text.replace(inner, () => `[${inner}](${href})`) : text;
  };
  const walk = (parent: Element) => {
    let run = "";
    const flush = () => { if (run.trim()) blocks.push(...run.split("\n").map((l) => l.trim()).filter(Boolean)); run = ""; };
    for (const node of parent.childNodes) {
      const tag = node instanceof HTMLElement ? node.tagName : "";
      if (/^H[1-6]$/.test(tag)) { flush(); const text = inline(node).replace(/\*\*|\n/g, "").trim(); if (text) blocks.push(`## ${text}`); }
      else if (tag === "UL" || tag === "OL") {
        flush();
        const items = [...(node as Element).querySelectorAll("li")].map((li) => inline(li).replace(/\s+/g, " ").trim()).filter(Boolean);
        if (items.length) blocks.push(items.map((t, i) => (tag === "OL" ? `${i + 1}. ${t}` : `- ${t}`)).join("\n"));
      } else if (node instanceof HTMLElement && node.querySelector("p,div,h1,h2,h3,h4,ul,ol,li,table")) { flush(); walk(node); }
      else if (/^(P|DIV|TR|SECTION|ARTICLE|BLOCKQUOTE|PRE|LI)$/.test(tag)) { flush(); run = inline(node); flush(); }
      else run += inline(node);
    }
    flush();
  };
  walk(body);
  return blocks.join("\n\n") || null;
}
