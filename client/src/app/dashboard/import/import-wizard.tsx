"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { guessColumn, parseCsv, toCsv, type Csv } from "@/lib/csv";
import { runImportAction, type ImportPayload, type ImportResult } from "./actions";
import { Working } from "@/components/ui/working";

export type ImportKind = "products" | "customers";
/** missing: not ready to give to anyone (no file yet, or no message for a service's buyers) */
type StoreProduct = { id: string; title: string; missing: boolean };
type Field = { key: string; label: string; required?: boolean; names: string[]; avoid?: string[]; help?: string };

const FIELDS: Record<ImportKind, Field[]> = {
  products: [
    { key: "title", label: "Title", required: true, names: ["title", "product name", "name", "product"] },
    { key: "price", label: "Price (naira)", required: true, names: ["price", "amount", "cost", "price ngn"], help: "₦2,500, 2500 and NGN 2500 all work. 0 or \"free\" for free." },
    { key: "currency", label: "Currency", names: ["currency"], help: "Products priced in another currency are left out, so $20 never becomes ₦20." },
    { key: "description", label: "Description", names: ["description", "details", "about", "summary"] },
    { key: "coverImageUrl", label: "Cover image link", names: ["cover image", "image url", "image", "cover", "thumbnail", "photo"], help: "A link to a JPG, PNG or WebP. We copy the image over." },
  ],
  customers: [
    { key: "email", label: "Email", required: true, names: ["email", "customer email", "buyer email", "email address"] },
    { key: "name", label: "Name", names: ["name", "customer name", "full name", "buyer name", "customer"], avoid: ["product", "email"] },
    { key: "product", label: "Product bought", names: ["product", "product name", "product title", "item", "title"], help: "Leave this out if everyone bought the same product." },
    { key: "purchasedAt", label: "Purchase date", names: ["date", "purchase date", "paid at", "created at", "order date"], help: "Optional. 2024-03-05 or 05/03/2024." },
  ],
};

const SOURCES = [
  { value: "selar", label: "Selar" },
  { value: "gumroad", label: "Gumroad" },
  { value: "paystack", label: "Paystack (payment pages)" },
  { value: "sheet", label: "Excel or Google Sheets" },
  { value: "other", label: "Somewhere else" },
];

const TEMPLATES: Record<ImportKind, string[][]> = {
  products: [
    ["Title", "Price", "Description", "Cover image link"],
    ["Social media template pack", "6500", "40 post designs you can edit on your phone.", "https://example.com/cover.jpg"],
    ["Small Business Budget Planner", "₦3,000", "A spreadsheet to plan your monthly budget.", ""],
  ],
  customers: [
    ["Email", "Name", "Product", "Purchase date"],
    ["tolu@example.com", "Tolu Adebayo", "Social media template pack", "05/03/2024"],
    ["emeka@example.com", "Emeka Obi", "Small Business Budget Planner", "2024-11-20"],
  ],
};

const control = "h-10 w-full rounded-xl border border-sand bg-white px-3 text-sm focus:outline-2 focus:outline-accent";
const button = "inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-semibold disabled:opacity-50";

function download(kind: ImportKind) {
  const blob = new Blob([`\uFEFF${toCsv(TEMPLATES[kind])}`], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `mindvill-${kind}-template.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export function ImportWizard({ initialKind, products, limits }: { initialKind: ImportKind | null; products: StoreProduct[]; limits: Record<ImportKind, number> }) {
  const [kind, setKind] = useState<ImportKind | null>(initialKind);
  const [fileName, setFileName] = useState("");
  const [csv, setCsv] = useState<Csv | null>(null);
  const [source, setSource] = useState("");
  const [map, setMap] = useState<Record<string, number>>({});
  const [productMap, setProductMap] = useState<Record<string, string>>({});
  const [singleProduct, setSingleProduct] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [done, setDone] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  // A file picked before the page finished loading never fired onChange: read it now
  useEffect(() => {
    const file = fileInput.current?.files?.[0];
    if (file && !csv) void onFile(file);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const fields = kind ? FIELDS[kind] : [];
  const col = (key: string) => map[key] ?? -1;
  const cell = (row: string[], key: string) => (col(key) >= 0 ? (row[col(key)] ?? "") : undefined);

  // Each different product name in the file, matched to one of the store's products
  const productValues = useMemo(() => {
    if (kind !== "customers" || !csv || col("product") < 0) return [];
    return [...new Set(csv.rows.map((r) => (r[col("product")] ?? "").trim()))].filter(Boolean).slice(0, 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, csv, map]);

  function reset(next: ImportKind | null = kind) {
    setKind(next);
    setCsv(null);
    setFileName("");
    setMap({});
    setProductMap({});
    setSingleProduct("");
    setPreview(null);
    setDone(null);
    setError(null);
  }

  async function onFile(file: File | undefined) {
    if (!file || !kind) return;
    setError(null);
    setPreview(null);
    if (file.size > 2 * 1024 * 1024) return setError("That file is bigger than 2 MB. Split it into smaller files.");
    const parsed = parseCsv(await file.text());
    if (!parsed.rows.length) return setError("We couldn't find any rows under the header line. Is it a CSV file?");
    if (parsed.rows.length > limits[kind]) {
      return setError(`This file has ${parsed.rows.length} rows. Import up to ${limits[kind]} at a time: split it and import each part.`);
    }
    setFileName(file.name);
    setCsv(parsed);
    // Only Selar's product export has both of these columns
    if (!source && ["unlisted", "sales closed"].every((h) => parsed.headers.some((x) => norm(x) === h))) setSource("selar");
    const guessed: Record<string, number> = {};
    const used = new Set<number>();
    for (const f of FIELDS[kind]) {
      const i = guessColumn(parsed.headers.map((h, n) => (used.has(n) ? "" : h)), f.names, f.avoid);
      if (i >= 0) {
        guessed[f.key] = i;
        used.add(i);
      }
    }
    setMap(guessed);
    if (kind === "customers" && guessed.product !== undefined) {
      const auto: Record<string, string> = {};
      for (const value of new Set(parsed.rows.map((r) => (r[guessed.product!] ?? "").trim()))) {
        const match = products.find((p) => norm(p.title) === norm(value)) ?? products.find((p) => value && norm(p.title).includes(norm(value)));
        if (match) auto[value] = match.id;
      }
      setProductMap(auto);
    }
  }

  function payload(dryRun: boolean): ImportPayload | null {
    if (!kind || !csv) return null;
    const common = { fileName, source: source || null, dryRun };
    if (kind === "products") {
      return {
        ...common, kind,
        rows: csv.rows.map((r) => ({ title: cell(r, "title"), price: cell(r, "price"), currency: cell(r, "currency"), description: cell(r, "description"), coverImageUrl: cell(r, "coverImageUrl") })),
      };
    }
    return {
      ...common, kind, sendEmail,
      rows: csv.rows.map((r) => ({
        email: cell(r, "email"),
        name: cell(r, "name"),
        purchasedAt: cell(r, "purchasedAt"),
        productId: col("product") >= 0 ? productMap[(r[col("product")] ?? "").trim()] || null : singleProduct || null,
      })),
    };
  }

  const missing = fields.filter((f) => f.required && col(f.key) < 0).map((f) => f.label);
  const needsProduct = kind === "customers" && col("product") < 0 && !singleProduct;

  function run(dryRun: boolean) {
    const p = payload(dryRun);
    if (!p) return;
    setError(null);
    start(async () => {
      const r = await runImportAction(p);
      if (r.error) return setError(r.error);
      if (dryRun) setPreview(r.result!);
      else setDone(r.result!);
    });
  }

  // ---------- Done ----------
  if (done && kind) {
    const s = done.summary;
    return (
      <section className="space-y-4 rounded-2xl border border-sand bg-paper p-5 sm:p-7" role="status">
        <p className="font-display text-3xl font-medium">
          {s.ok} {kind === "products" ? (s.ok === 1 ? "product" : "products") : s.ok === 1 ? "customer" : "customers"} imported
        </p>
        <ul className="space-y-1 text-sm text-dust">
          {s.skip > 0 && <li>{s.skip} skipped (already here, or repeated in the file).</li>}
          {s.error > 0 && <li>{s.error} had problems and weren&apos;t imported. Fix them in the file and import it again: rows already imported are skipped.</li>}
          {kind === "products" && <li>They&apos;re saved as drafts. Upload each product&apos;s files, then publish it.</li>}
          {kind === "products" && s.ok > 0 && col("description") < 0 && <li>Your file had no descriptions, so add those too.</li>}
          {kind === "products" && !!done.coversMissing && <li>{done.coversMissing} cover images couldn&apos;t be copied. Add them on each product.</li>}
          {kind === "customers" && (
            <li>
              {sendEmail
                ? done.emailsSent
                  ? `${done.emailsSent} customers were emailed their private link.`
                  : "Emails aren't set up yet, so none went out. Share links from the Sales page instead."
                : "No emails were sent. Each customer's link is on the Sales page."}
            </li>
          )}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Link href={kind === "products" ? "/dashboard/products" : "/dashboard/sales"} className={`${button} bg-brand text-white hover:bg-brand-dark`}>
            {kind === "products" ? "Go to products" : "Go to sales"}
          </Link>
          <button type="button" onClick={() => reset(kind === "products" ? "customers" : "products")} className={`${button} bg-sand/60 hover:bg-sand`}>
            {kind === "products" ? "Now import customers" : "Import products"}
          </button>
        </div>
      </section>
    );
  }

  // ---------- Step 1: what to import ----------
  if (!kind) {
    return (
      <section className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        {(["products", "customers"] as const).map((k) => (
          <div key={k} className="flex flex-col rounded-2xl border border-sand bg-paper p-5 sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-dust">{k === "products" ? "Step 1" : "Step 2"}</p>
            <h2 className="font-display mt-1 text-2xl font-medium">{k === "products" ? "Products" : "Customers"}</h2>
            <p className="mt-2 flex-1 text-sm text-dust">
              {k === "products"
                ? "Title, price, description and cover image. They come in as drafts, so you can upload the files before publishing."
                : "Email, name and the product each person bought. They get access without paying again, and nothing else: no marketing emails."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => reset(k)} className={`${button} bg-brand text-white hover:bg-brand-dark`}>
                Import {k}
              </button>
              <button type="button" onClick={() => download(k)} className={`${button} bg-sand/60 hover:bg-sand`}>
                Download a template
              </button>
            </div>
          </div>
        ))}
      </section>
    );
  }

  // ---------- Steps 2-4: file, columns, check ----------
  const shown = preview ? [...preview.rows].sort((a, b) => (a.status === b.status ? a.row - b.row : a.status === "error" ? -1 : b.status === "error" ? 1 : a.status === "skip" ? -1 : 1)) : [];
  return (
    <section className="space-y-6 rounded-2xl border border-sand bg-paper p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-medium">Import {kind}</h2>
        <button type="button" onClick={() => reset(null)} className="text-sm font-semibold text-dust hover:text-ink">
          ← Choose again
        </button>
      </div>

      {kind === "customers" && products.length === 0 && (
        <p className="rounded-xl bg-sand/60 p-3 text-sm">
          You don&apos;t have any products yet. <button type="button" className="font-semibold text-accent" onClick={() => reset("products")}>Import your products</button> first.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 text-sm">
          <span className="font-semibold">CSV file</span>
          <input ref={fileInput} type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])}
            className="block w-full text-sm file:mr-3 file:h-10 file:rounded-full file:border-0 file:bg-brand file:px-4 file:font-semibold file:text-white" />
          <span className="block text-xs text-dust">
            Up to {limits[kind]} rows. In Excel or Google Sheets: File → Download → CSV.{" "}
            <button type="button" onClick={() => download(kind)} className="font-semibold text-accent">Template</button>
          </span>
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-semibold">Where is it from?</span>
          <select value={source} onChange={(e) => setSource(e.target.value)} className={control}>
            <option value="">Choose (optional)</option>
            {SOURCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
      </div>

      {csv && (
        <>
          <div>
            <h3 className="font-semibold">Match your columns</h3>
            <p className="text-sm text-dust [overflow-wrap:anywhere]">
              {fileName}: {csv.rows.length} rows. We guessed from the column names; change any that are wrong.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {fields.map((f) => (
                <label key={f.key} className="space-y-1 text-sm">
                  <span className="font-medium">
                    {f.label} {f.required ? <span className="text-clay">*</span> : <span className="text-dust">(optional)</span>}
                  </span>
                  <select aria-label={f.label} value={col(f.key)} className={control}
                    onChange={(e) => { setMap({ ...map, [f.key]: Number(e.target.value) }); setPreview(null); }}>
                    <option value={-1}>Not in my file</option>
                    {csv.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h}{csv.rows[0]?.[i] ? ` (e.g. ${csv.rows[0][i]!.slice(0, 30)})` : ""}
                      </option>
                    ))}
                  </select>
                  {f.help && <span className="block text-xs text-dust">{f.help}</span>}
                </label>
              ))}
            </div>
          </div>

          {kind === "customers" && col("product") < 0 && (
            <label className="block space-y-1 text-sm">
              <span className="font-semibold">Which product did everyone in this file buy?</span>
              <select aria-label="Product for every row" value={singleProduct} onChange={(e) => { setSingleProduct(e.target.value); setPreview(null); }} className={control}>
                <option value="">Choose a product</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.title}{p.missing ? " (not finished yet)" : ""}</option>)}
              </select>
            </label>
          )}

          {productValues.length > 0 && (
            <div>
              <h3 className="font-semibold">Match the products</h3>
              <p className="text-sm text-dust">Each product name in your file, and which of your products it is.</p>
              <ul className="mt-3 divide-y divide-sand rounded-2xl border border-sand">
                {productValues.map((v) => (
                  <li key={v} className="grid gap-2 p-3 sm:grid-cols-2 sm:items-center">
                    <span className="truncate text-sm font-medium">{v}</span>
                    <select aria-label={`Product for ${v}`} value={productMap[v] ?? ""} className={control}
                      onChange={(e) => { setProductMap({ ...productMap, [v]: e.target.value }); setPreview(null); }}>
                      <option value="">Skip these rows</option>
                      {products.map((p) => <option key={p.id} value={p.id}>{p.title}{p.missing ? " (not finished yet)" : ""}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {kind === "customers" && (
            <label className="flex items-start gap-2.5 rounded-2xl bg-cream/70 p-4 text-sm">
              <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} className="mt-0.5 h-4 w-4 accent-forest" />
              <span>
                <span className="font-semibold">Email each customer their private link</span>
                <span className="block text-dust">
                  One email each, saying your store has moved and their purchase came with you. That&apos;s the only email they get: imported
                  customers never receive marketing.
                </span>
              </span>
            </label>
          )}

          {error && <p role="alert" className="rounded-xl bg-clay/10 p-3 text-sm text-clay">{error}</p>}
          {missing.length > 0 && <p className="text-sm text-clay">Choose a column for: {missing.join(", ")}.</p>}

          {!preview ? (
            <div className="flex flex-wrap items-center gap-4">
            <button type="button" disabled={pending || missing.length > 0 || needsProduct} onClick={() => run(true)} className={`${button} bg-brand text-white hover:bg-brand-dark`}>
              {pending ? "Checking…" : "Check my file"}
            </button>
            {pending && <Working say="Reading your file" />}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2 text-sm">
                <span className="rounded-full bg-leaf/10 px-3 py-1 font-semibold text-leaf">{preview.summary.ok} ready</span>
                {preview.summary.skip > 0 && <span className="rounded-full bg-sand px-3 py-1 font-semibold">{preview.summary.skip} will be skipped</span>}
                {preview.summary.error > 0 && <span className="rounded-full bg-clay/10 px-3 py-1 font-semibold text-clay">{preview.summary.error} with problems</span>}
              </div>
              <div className="max-h-96 overflow-auto rounded-2xl border border-sand">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-cream text-xs uppercase tracking-wider text-dust">
                    <tr><th className="hidden p-2.5 sm:table-cell">Row</th><th className="p-2.5">{kind === "products" ? "Product" : "Customer"}</th><th className="p-2.5">What happens</th></tr>
                  </thead>
                  <tbody className="divide-y divide-sand">
                    {shown.slice(0, 300).map((r) => (
                      <tr key={r.row} className={r.status === "error" ? "bg-clay/5" : ""}>
                        <td className="hidden p-2.5 text-dust sm:table-cell">{r.row}</td>
                        <td className="max-w-[9rem] truncate p-2.5 font-medium sm:max-w-[16rem]" title={`Row ${r.row}`}>{r.label}</td>
                        <td className="p-2.5">
                          <span className={r.status === "ok" ? "text-forest" : r.status === "error" ? "text-clay" : "text-dust"}>
                            {r.status === "ok" ? (kind === "customers" && r.message ? `Gets "${r.message}"` : "Will be added") : r.message}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" disabled={pending || preview.summary.ok === 0} onClick={() => run(false)} className={`${button} bg-brand text-white hover:bg-brand-dark`}>
                  {pending ? "Importing…" : `Import ${preview.summary.ok} ${kind === "products" ? (preview.summary.ok === 1 ? "product" : "products") : preview.summary.ok === 1 ? "customer" : "customers"}`}
                </button>
                {pending ? <Working say="Importing" /> : <span className="text-sm text-dust">Rows with problems are left out. You can fix them and import the file again.</span>}
              </div>
            </div>
          )}
        </>
      )}
      {!csv && error && <p role="alert" className="rounded-xl bg-clay/10 p-3 text-sm text-clay">{error}</p>}
    </section>
  );
}
