// A small CSV reader for imports: quoted fields, "" inside quotes, line breaks inside quotes,
// Windows line endings, a leading BOM (Excel), and comma, semicolon or tab separators.

export type Csv = { headers: string[]; rows: string[][] };

function detectDelimiter(text: string) {
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const counts = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length] as const);
  return counts.sort((a, b) => b[1] - a[1])[0]![0];
}

export function parseCsv(input: string): Csv {
  const text = input.replace(/^\uFEFF/, "");
  const d = detectDelimiter(text);
  const out: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === d) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      out.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    out.push(row);
  }
  const nonEmpty = out.filter((r) => r.some((cell) => cell.trim() !== ""));
  const [headerRow = [], ...rows] = nonEmpty;
  const headers = headerRow.map((h, i) => h.trim() || `Column ${i + 1}`);
  return { headers, rows };
}

/** Turns rows into a CSV file (for the templates) */
export function toCsv(rows: string[][]) {
  return rows.map((r) => r.map((c) => (/[",\n;]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\r\n");
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The header most likely to hold a field, from common export names */
export function guessColumn(headers: string[], names: string[], avoid: string[] = []): number {
  const h = headers.map(norm);
  for (const name of names.map(norm)) {
    const exact = h.findIndex((x) => x === name);
    if (exact !== -1) return exact;
  }
  for (const name of names.map(norm)) {
    const partial = h.findIndex((x) => x.includes(name) && !avoid.some((a) => x.includes(norm(a))));
    if (partial !== -1) return partial;
  }
  return -1;
}
