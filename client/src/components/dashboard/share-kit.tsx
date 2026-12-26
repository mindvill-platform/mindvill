"use client";

import { useState } from "react";
import { ArrowIcon, CheckIcon, CopyIcon, DownloadIcon, LockIcon, ShareIcon, WhatsAppIcon, XIcon } from "./icons";
import { brand } from "@/lib/brand";

type Props = {
  storeName: string;
  url: string; // https://mindvill.com/creator/ada-books
  qrSvg: string; // made on the server, so it's in the first paint
  live: boolean;
};

export function ShareKit({ storeName, url, qrSvg, live }: Props) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const display = url.replace(/^https?:\/\//, "");
  const [host, ...rest] = display.split("/");
  const message = `Shop ${storeName} on ${brand.name}: ${url}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Couldn’t copy. Press and hold the link to copy it.");
    }
  }

  async function nativeShare() {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: storeName, text: `Shop ${storeName} on ${brand.name}`, url });
    } catch {
      // The seller closed the share sheet: nothing to do.
    }
  }

  async function downloadPoster() {
    setError(null);
    try {
      await drawPoster(storeName, url, display);
    } catch (e) {
      console.error(e);
      setError("Couldn’t make the poster. Please try again.");
    }
  }

  const btn =
    "inline-flex h-11 items-center justify-center gap-2 rounded-full border text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45";

  return (
    <section className="rounded-[1.75rem] border border-sand bg-paper p-6 sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-dust">Your store link</p>
        {!live && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sand/70 px-2.5 py-1 text-xs font-semibold text-ink/70">
            <LockIcon width={13} height={13} /> Soon
          </span>
        )}
      </div>
      <p className="mt-2 text-xl font-semibold leading-tight [overflow-wrap:anywhere] sm:text-2xl">
        <span className="text-dust">{host}/</span>
        <span className="text-forest">{rest.join("/")}</span>
      </p>

      <div className="mt-5 flex gap-5">
        <div className="grid flex-1 grid-cols-2 content-start gap-2 lg:grid-cols-1 min-[1500px]:grid-cols-2">
          <button type="button" onClick={copy} disabled={!live} className={`${btn} col-span-full border-forest bg-forest text-cream hover:bg-forest-soft`}>
            {copied ? <CheckIcon width={17} height={17} /> : <CopyIcon width={17} height={17} />}
            {copied ? "Copied" : "Copy link"}
          </button>
          {live ? (
            <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className={`${btn} border-sand bg-cream text-ink hover:border-ink/30`}>
              <WhatsAppIcon className="text-[#1f9d55]" /> WhatsApp
            </a>
          ) : (
            <button type="button" disabled className={`${btn} border-sand bg-cream text-ink`}>
              <WhatsAppIcon /> WhatsApp
            </button>
          )}
          {live ? (
            <a href={`https://x.com/intent/tweet?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className={`${btn} border-sand bg-cream text-ink hover:border-ink/30`}>
              <XIcon /> Post on X
            </a>
          ) : (
            <button type="button" disabled className={`${btn} border-sand bg-cream text-ink`}>
              <XIcon /> Post on X
            </button>
          )}
          <button type="button" onClick={nativeShare} disabled={!live} className={`${btn} col-span-full border-sand bg-cream text-ink hover:border-ink/30`}>
            <ShareIcon width={17} height={17} /> Instagram & more
          </button>
        </div>

        <div className="hidden w-32 shrink-0 flex-col items-center gap-2 min-[420px]:flex">
          <div className={`relative w-full rounded-2xl border border-sand bg-[#f4ede1] p-2.5 ${live ? "" : "opacity-40"}`}>
            <div className="aspect-square w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
          </div>
          <button
            type="button"
            onClick={downloadPoster}
            disabled={!live}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:underline disabled:cursor-not-allowed disabled:opacity-45 disabled:no-underline"
          >
            <DownloadIcon width={15} height={15} /> QR poster
          </button>
        </div>
      </div>

      {live && (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline"
        >
          View your store <ArrowIcon width={15} height={15} />
        </a>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-clay">{error}</p>}
      {!live && (
        <p className="mt-4 border-t border-dashed border-sand pt-4 text-sm leading-relaxed text-dust">
          Sharing is paused for now. Your link and QR code won’t change.
        </p>
      )}
    </section>
  );
}

/** A 1080×1350 poster (Instagram portrait size) for a shop counter, a flyer or a status. */
async function drawPoster(storeName: string, url: string, display: string) {
  const QRCode = (await import("qrcode")).default;
  await document.fonts.ready;
  const css = getComputedStyle(document.documentElement);
  const displayFont = css.getPropertyValue("--font-fraunces").trim() || "Georgia, serif";
  const uiFont = css.getPropertyValue("--font-ui").trim() || "system-ui, sans-serif";

  const W = 1080, H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#f4ede1";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#0f3a2b";
  ctx.beginPath();
  ctx.roundRect(60, 60, W - 120, H - 120, 56);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.fillStyle = "#9db0ff";
  ctx.font = `600 30px ${uiFont}`;
  ctx.fillText("SCAN TO SHOP", W / 2, 205);

  ctx.fillStyle = "#f4ede1";
  let size = 92;
  ctx.font = `500 ${size}px ${displayFont}`;
  while (ctx.measureText(storeName).width > W - 240 && size > 44) {
    size -= 4;
    ctx.font = `500 ${size}px ${displayFont}`;
  }
  ctx.fillText(storeName, W / 2, 315);

  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, url, { width: 560, margin: 0, color: { dark: "#0f3a2b", light: "#fbf7f0" }, errorCorrectionLevel: "M" });
  ctx.fillStyle = "#fbf7f0";
  ctx.beginPath();
  ctx.roundRect((W - 640) / 2, 390, 640, 640, 40);
  ctx.fill();
  ctx.drawImage(qr, (W - 560) / 2, 430);

  ctx.fillStyle = "#f4ede1";
  ctx.font = `600 44px ${uiFont}`;
  ctx.fillText(display, W / 2, 1130);
  ctx.fillStyle = "rgba(244,237,225,0.6)";
  ctx.font = `400 28px ${uiFont}`;
  ctx.fillText(`Powered by ${brand.name}`, W / 2, 1195);

  const link = document.createElement("a");
  link.download = `${display.split("/").pop() || "store"}-qr.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
