import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../env.js";
import { HttpError } from "./errors.js";

export const BUCKETS = {
  files: "product-files",   // private: buyers get short-lived signed links after paying
  covers: "product-covers", // public: shown on product pages
} as const;

export const COVER_MAX_BYTES = 5 * 1024 * 1024;
export const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const productFileMaxBytes = () => env.maxProductFileMb * 1024 * 1024;

let client: SupabaseClient | undefined;

/** Supabase Storage with the secret key. Server-side only. */
export function storage() {
  if (!env.supabaseSecretKey) {
    throw new HttpError(
      503,
      "File uploads aren't set up yet. Add SUPABASE_SECRET_KEY to server/.env and run npm run storage:setup.",
      "storage_not_configured",
    );
  }
  client ??= createClient(env.supabaseUrl, env.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client.storage;
}

// Programs that could harm a buyer's device. Archives (.zip) stay allowed: they're how
// templates and courses are usually delivered.
const BLOCKED_EXTENSIONS = new Set([
  "exe", "msi", "msix", "bat", "cmd", "com", "scr", "pif", "vb", "vbs", "vbe", "js", "jse", "wsf", "wsh", "hta", "cpl", "msc",
  "ps1", "sh", "jar", "lnk", "reg",
]);

export function fileExtension(name: string) {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

/**
 * A file name as the buyer's device will see it: Windows drops dots and spaces at the end, and
 * invisible characters can make "book[hidden]fdp.exe" look like a PDF.
 */
export function cleanFileName(name: string) {
  return name.replace(/[\p{Cc}\p{Cf}]/gu, "").replace(/[.\s]+$/, "").trim();
}

export function isBlockedFile(name: string) {
  return BLOCKED_EXTENSIONS.has(fileExtension(cleanFileName(name)));
}

/** A storage-safe version of a file name: "My Ebook (v2).pdf" → "My-Ebook-v2.pdf" */
export function safeFileName(name: string) {
  const ext = fileExtension(name);
  const base = (ext ? name.slice(0, -(ext.length + 1)) : name)
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${base || "file"}${ext ? `.${ext.replace(/[^a-z0-9]/g, "")}` : ""}`;
}
