// Turns a product document into the PDF buyers download: cover, contents, one chapter per section.
// Guides and prompt packs are A5, which reads well on a phone; things people print and fill in are A4.
import PDFDocument from "pdfkit";
import { FONT_CHARS, bold, italic, regular, serif } from "../assets/fonts.js";
import { THEMES, parseBlocks, type Block, type ProductDoc, type Run } from "./document.js";

const INK = "#1d1b17";
const GREY = "#6b665d";
const RULE = "#d9d4ca";

const REPLACE: Record<string, string> = { "→": "›", "⇒": "›", "✓": "•", "✔": "•", "✅": "•", "★": "*", "\t": " ", "\u00ad": "" };
const UNDRAWABLE = new RegExp(`[^${FONT_CHARS}\\n]`, "gu");

/** Only what the fonts can draw, so buyers never see empty boxes. Emoji are left out. */
export function printable(text: string) {
  return text
    .normalize("NFC")
    .replace(/[→⇒✓✔✅★\t\u00ad]/g, (c) => REPLACE[c]!)
    .replace(UNDRAWABLE, "")
    .replace(/ {2,}/g, " ");
}

/** True for text mostly in an alphabet the PDF can't show, such as Arabic or Amharic */
export function unprintableScript(text: string) {
  const letters = text.normalize("NFC").match(/\p{L}/gu) ?? [];
  const missing = letters.filter((c) => new RegExp(`[^${FONT_CHARS}]`, "u").test(c)).length;
  return missing > 0 && missing / letters.length > 0.02;
}

type Pdf = InstanceType<typeof PDFDocument>;

export async function renderPdf(doc: ProductDoc, by: string): Promise<Buffer> {
  const theme = THEMES[doc.theme];
  const print = doc.kind === "workbook" || doc.kind === "checklist" || doc.kind === "planner";
  const margin = print ? 60 : 44;
  const size = print ? 11 : 10.5;
  const pdf: Pdf = new PDFDocument({
    size: print ? "A4" : "A5",
    margins: { top: margin, left: margin, right: margin, bottom: margin + 14 },
    bufferPages: true,
    lang: "en-NG",
    displayTitle: true,
    font: regular as unknown as string, // pdfkit takes a buffer here; its types only say string
    info: { Title: printable(doc.title), Author: printable(by), Creator: "Mindvill" },
  });
  pdf.registerFont("regular", regular).registerFont("bold", bold).registerFont("italic", italic).registerFont("serif", serif);
  const chunks: Buffer[] = [];
  pdf.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve, reject) => {
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);
  });

  const { width: W, height: H } = pdf.page;
  const width = W - margin * 2;
  const bottom = () => H - margin - 14;
  const room = (needed: number) => {
    if (pdf.y + needed > bottom()) pdf.addPage();
  };
  const plain = (runs: Run[]) => printable(runs.map((r) => r.text).join(""));

  /** Text with bold, italic and links, starting at x */
  const write = (runs: Run[], x: number, w: number, color = INK, fontSize = size) => {
    const parts = runs.map((r) => ({ ...r, text: printable(r.text) })).filter((r) => r.text);
    if (!parts.length) return;
    pdf.fontSize(fontSize);
    parts.forEach((r, i) => {
      pdf.font(r.bold ? "bold" : r.italic ? "italic" : "regular").fillColor(r.link ? theme.main : color);
      const options = { width: w, lineGap: 3.2, continued: i < parts.length - 1, link: r.link ?? null, underline: Boolean(r.link) };
      if (i === 0) pdf.text(r.text, x, pdf.y, options as PDFKit.Mixins.TextOptions);
      else pdf.text(r.text, options as PDFKit.Mixins.TextOptions);
    });
  };
  const heightOf = (runs: Run[], w: number, fontSize = size) => pdf.font("bold").fontSize(fontSize).heightOfString(plain(runs) || " ", { width: w, lineGap: 3.2 });

  const draw = (block: Block) => {
    switch (block.type) {
      case "heading": {
        const s = block.level === 2 ? size + 4 : size + 1.5;
        room(s * 5);
        pdf.y += block.level === 2 ? 10 : 6;
        pdf.font("bold").fontSize(s).fillColor(theme.main).text(plain(block.runs), margin, pdf.y, { width, lineGap: 1 });
        pdf.y += 5;
        return;
      }
      case "text":
        room(size * 2.6);
        write(block.runs, margin, width);
        pdf.y += 8;
        return;
      case "list":
        block.items.forEach((runs, i) => {
          const indent = block.style === "number" ? 22 : block.style === "check" ? 22 : 15;
          room(Math.min(heightOf(runs, width - indent), 90));
          const y = pdf.y;
          if (block.style === "check") pdf.lineWidth(1).strokeColor(theme.main).roundedRect(margin + 1, y + 2.5, 10, 10, 2).stroke();
          else if (block.style === "number") pdf.font("bold").fontSize(size).fillColor(theme.main).text(`${block.start + i}.`, margin, y, { width: 20, lineBreak: false });
          else pdf.circle(margin + 5, y + size * 0.72, 1.9).fill(theme.main);
          pdf.y = y;
          if (plain(runs).trim()) write(runs, margin + indent, width - indent);
          else pdf.y += size * 1.6;
          pdf.y += block.style === "check" ? 6 : 3.5;
        });
        pdf.y += 5;
        return;
      case "tip":
      case "copy": {
        const paragraphs = block.type === "tip" ? block.paragraphs : block.text.split("\n").map((text): Run[] => [{ text }]);
        const inner = width - 28;
        const gap = block.type === "tip" ? 5 : 1;
        const h = paragraphs.reduce((sum, p) => sum + heightOf(p, inner) + gap, 0) + 20;
        // Too tall for one page: no box, just the words
        const boxed = h < (bottom() - margin) * 0.9;
        if (boxed) {
          room(h + 8);
          const y = pdf.y + 2;
          pdf.roundedRect(margin, y, width, h, 5).fill(block.type === "tip" ? theme.tint : "#f4f2ee");
          pdf.rect(margin, y + 5, 3, h - 10).fill(block.type === "tip" ? theme.main : theme.accent);
          pdf.y = y + 10;
          for (const p of paragraphs) {
            if (plain(p).trim()) write(p, margin + 16, inner);
            else pdf.y += size;
            pdf.y += gap;
          }
          pdf.y = y + h + 10;
        } else {
          for (const p of paragraphs) if (plain(p).trim()) draw({ type: "text", runs: p });
        }
        return;
      }
      case "table": {
        const columns = Math.max(...block.rows.map((r) => r.length));
        const s = size - (columns > 3 ? 2 : 1);
        // Wider columns for longer text, but none thinner than half an equal share
        const weight = Array.from({ length: columns }, (_, c) => Math.min(60, Math.max(6, ...block.rows.map((r) => plain(r[c] ?? []).length))));
        const total = weight.reduce((a, b) => a + b, 0);
        const floor = width / columns / 2;
        const spare = width - floor * columns;
        const widths = weight.map((v) => floor + (spare * v) / total);
        const heights = block.rows.map((row) => Math.max(...widths.map((w, c) => heightOf(row[c] ?? [], w - 12, s))) + 11);
        block.rows.forEach((row, i) => {
          const h = heights[i]!;
          // The heading row moves with the row under it
          room(i === 0 ? h + (heights[1] ?? 0) : h);
          const y = pdf.y;
          if (i === 0) pdf.rect(margin, y, width, h).fill(theme.main);
          else if (i % 2 === 0) pdf.rect(margin, y, width, h).fill(theme.tint);
          let x = margin;
          widths.forEach((w, c) => {
            pdf.y = y + 5;
            const runs = row[c] ?? [];
            write(i === 0 ? runs.map((r) => ({ ...r, bold: true })) : runs, x + 6, w - 12, i === 0 ? "#ffffff" : INK, s);
            x += w;
          });
          pdf.lineWidth(0.5).strokeColor(RULE).moveTo(margin, y + h).lineTo(margin + width, y + h).stroke();
          pdf.y = y + h;
        });
        pdf.y += 12;
        return;
      }
      case "lines":
        for (let i = 0; i < block.count; i++) {
          room(24);
          pdf.y += 22;
          pdf.lineWidth(0.7).strokeColor("#b9b3a7").moveTo(margin, pdf.y).lineTo(margin + width, pdf.y).stroke();
        }
        pdf.y += 14;
    }
  };

  // Cover
  pdf.rect(0, 0, W, H).fill(theme.main);
  pdf.rect(margin, H * 0.24, 44, 4).fill(theme.accent);
  let titleSize = print ? 40 : 30;
  const title = printable(doc.title);
  while (titleSize > 16 && pdf.font("serif").fontSize(titleSize).heightOfString(title, { width }) > H * 0.36) titleSize -= 2;
  pdf.fillColor("#ffffff").text(title, margin, H * 0.24 + 22, { width, lineGap: 2 });
  if (doc.subtitle) pdf.font("regular").fontSize(print ? 15 : 12).fillOpacity(0.85).text(printable(doc.subtitle).slice(0, 220), margin, pdf.y + 12, { width, lineGap: 3 }).fillOpacity(1);
  pdf.font("bold").fontSize(print ? 13 : 11).fillColor("#ffffff").text(printable(by), margin, H - margin - 40, { width, height: 20, ellipsis: true });

  // Contents: filled in at the end, once the page numbers are known
  pdf.addPage();
  const contents = pdf.bufferedPageRange().count - 1;
  const starts: number[] = [];

  doc.sections.forEach((section, i) => {
    pdf.addPage();
    starts.push(pdf.bufferedPageRange().count);
    pdf.addNamedDestination(`section-${i + 1}`);
    pdf.outline.addItem(printable(section.title));
    pdf.font("bold").fontSize(9).fillColor(GREY).text(`${i + 1} / ${doc.sections.length}`, margin, margin, { width });
    pdf.font("serif").fontSize(print ? 24 : 20).fillColor(theme.main).text(printable(section.title), margin, pdf.y + 4, { width, lineGap: 1 });
    pdf.rect(margin, pdf.y + 8, 32, 3).fill(theme.accent);
    pdf.y += 26;
    // Models like to repeat the section's title as its first line
    const blocks = parseBlocks(section.body);
    const first = blocks[0];
    if (first?.type === "heading" && plain(first.runs).trim().toLowerCase() === printable(section.title).trim().toLowerCase()) blocks.shift();
    blocks.forEach(draw);
  });

  const pages = pdf.bufferedPageRange().count;
  // The footer sits in the bottom margin; without this, writing there would start a new page
  const footer = (page: number, fn: () => void) => {
    pdf.switchToPage(page);
    pdf.page.margins.bottom = 0;
    fn();
  };
  footer(contents, () => {
    pdf.font("serif").fontSize(print ? 24 : 20).fillColor(theme.main).text("What's inside", margin, margin, { width });
    const top = pdf.y + 16;
    const step = Math.min(print ? 30 : 26, (bottom() - top) / Math.max(1, doc.sections.length));
    doc.sections.forEach((section, i) => {
      const y = top + i * step;
      pdf.font("bold").fontSize(size).fillColor(theme.main).text(String(i + 1), margin, y, { width: 22, lineBreak: false });
      pdf.font("regular").fillColor(INK).text(printable(section.title), margin + 24, y, { width: width - 60, height: size * 1.4, ellipsis: true, goTo: `section-${i + 1}` });
      pdf.fillColor(GREY).text(String(starts[i]), margin + width - 30, y, { width: 30, align: "right", lineBreak: false });
    });
  });
  for (let p = 1; p < pages; p++) {
    footer(p, () => {
      pdf.font("regular").fontSize(8).fillColor(GREY);
      pdf.text(title, margin, H - margin + 4, { width: width - 40, height: 11, ellipsis: true });
      pdf.text(String(p + 1), margin + width - 30, H - margin + 4, { width: 30, align: "right", lineBreak: false });
    });
  }
  pdf.end();
  return done;
}
