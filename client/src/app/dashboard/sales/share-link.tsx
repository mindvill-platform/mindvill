"use client";

import { useState } from "react";
import type { ProductKind } from "@/lib/api";
import { CheckIcon, CopyIcon, WhatsAppIcon } from "@/components/dashboard/icons";

/** A WhatsApp message with their private link, ready to send to the buyer. */
export function whatsappText(productTitle: string, url: string, buyerName: string | null, kind: ProductKind) {
  const hello = buyerName ? `Hi ${buyerName.split(" ")[0]}!` : "Hi!";
  if (kind === "course") return `${hello} You're on "${productTitle}". Open the course here: ${url}\n\nKeep the link safe. It's yours, and works on any phone or laptop.`;
  return kind === "service"
    ? `${hello} Your order for "${productTitle}" is confirmed. See what happens next: ${url}`
    : `${hello} Thank you for buying "${productTitle}". Your files are here: ${url}\n\nKeep the link safe. It works on any phone or laptop.`;
}

export function CopyLinkButton({ url, className = "" }: { url: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this link", url);
    }
  }
  return (
    <button type="button" onClick={copy} className={className}>
      {copied ? <CheckIcon width={16} height={16} /> : <CopyIcon width={16} height={16} />}
      {copied ? "Copied" : "Copy link"}
    </button>
  );
}

export function WhatsAppLink({ text, className = "" }: { text: string; className?: string }) {
  return (
    <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className={className}>
      <WhatsAppIcon width={16} height={16} />
      WhatsApp
    </a>
  );
}
