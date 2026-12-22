import Link from "next/link";
import type { ReactNode } from "react";
import { brand } from "@/lib/brand";

const fill = (text: string) =>
  text.replaceAll("{brand}", brand.name).replaceAll("{operator}", brand.operator).replaceAll("{support}", "\u0000support\u0000");

/** Text with [links](/path), **bold**, and {brand}/{support}/{operator} filled in */
export function RichText({ text, linkClass = "font-semibold text-accent underline-offset-2 hover:underline" }: { text: string; linkClass?: string }) {
  const parts: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\u0000support\u0000/g;
  const source = fill(text);
  let last = 0;
  for (const m of source.matchAll(pattern)) {
    if (m.index > last) parts.push(source.slice(last, m.index));
    const key = m.index;
    if (m[1] && m[2]) {
      parts.push(
        <Link key={key} href={m[2]} className={linkClass}>
          {m[1]}
        </Link>,
      );
    } else if (m[3]) {
      parts.push(<strong key={key} className="font-semibold">{m[3]}</strong>);
    } else {
      parts.push(
        <a key={key} href={`mailto:${brand.supportEmail}`} className={linkClass}>
          {brand.supportEmail}
        </a>,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < source.length) parts.push(source.slice(last));
  return <>{parts}</>;
}

export const plain = (text: string) => fill(text).replaceAll("\u0000support\u0000", brand.supportEmail).replace(/\*\*|\[([^\]]+)\]\([^)]+\)/g, "$1");
