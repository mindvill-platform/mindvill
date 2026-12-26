"use client";

import { THEMES, type ProductDoc } from "@/lib/document";

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return line ? [...lines, line] : lines;
}

/** A square store cover that matches the PDF's, drawn in the browser. The creator can swap it for their own. */
export async function drawCover(doc: ProductDoc, by: string): Promise<File | null> {
  const size = 1200;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const css = getComputedStyle(document.documentElement);
  const family = (name: string, fallback: string) => [css.getPropertyValue(name).trim(), fallback].filter(Boolean).join(", ");
  const serif = family("--font-serif-face", "Georgia, serif");
  const sans = family("--font-ui", "system-ui, sans-serif");
  await Promise.all([document.fonts.load(`600 90px ${serif}`), document.fonts.load(`500 40px ${sans}`)]).catch(() => {});

  const theme = THEMES[doc.theme];
  const pad = 110;
  ctx.fillStyle = theme.main;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(pad, 200, 110, 10);

  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "top";
  let font = 112;
  let lines: string[];
  do {
    font -= 6;
    ctx.font = `600 ${font}px ${serif}`;
    lines = wrap(ctx, doc.title, size - pad * 2);
  } while (font > 46 && (lines.length * font * 1.14 > 520 || lines.some((l) => ctx.measureText(l).width > size - pad * 2)));
  let y = 256;
  for (const line of lines) {
    ctx.fillText(line, pad, y);
    y += font * 1.14;
  }
  ctx.globalAlpha = 0.85;
  ctx.font = `400 38px ${sans}`;
  y += 24;
  for (const line of wrap(ctx, doc.subtitle, size - pad * 2).slice(0, 3)) {
    ctx.fillText(line, pad, y);
    y += 52;
  }
  ctx.globalAlpha = 1;
  ctx.font = `600 36px ${sans}`;
  ctx.fillText(by, pad, size - 150, size - pad * 2);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  return blob && new File([blob], "cover.png", { type: "image/png" });
}
