import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { COVER_MAX_BYTES } from "./storage.js";

// Cover images in an import are links to another site. The server downloads them, so it must
// never be pointed at itself or the private network (SSRF): only public addresses are fetched.
const privateRanges = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) privateRanges.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["::ffff:0:0", 96], ["ff00::", 8]] as const) {
  privateRanges.addSubnet(net, bits, "ipv6");
}

// Only for local testing, where the test image server runs on this machine
const allowPrivate = process.env.IMPORT_ALLOW_PRIVATE_URLS === "1" && process.env.NODE_ENV !== "production" && !process.env.VERCEL;

async function assertPublicHost(url: URL) {
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Use a link that starts with https://");
  if (url.username || url.password) throw new Error("The link can't contain a password");
  if (allowPrivate) return;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host) ? [{ address: host, family: isIP(host) }] : await lookup(host, { all: true, verbatim: true });
  if (!addresses.length) throw new Error("That website couldn't be found");
  for (const a of addresses) {
    if (privateRanges.check(a.address, a.family === 6 ? "ipv6" : "ipv4")) throw new Error("That link points to a private address");
  }
}

const SIGNATURES: [string, (b: Uint8Array) => boolean][] = [
  ["image/jpeg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ["image/png", (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47],
  ["image/webp", (b) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50],
];

/**
 * Downloads a JPG, PNG or WebP image from a public link, up to 5 MB, following at most three
 * redirects. The type is read from the file itself, not from what the other site says.
 */
export async function fetchRemoteImage(link: string): Promise<{ bytes: Uint8Array; contentType: string; ext: string }> {
  let url = new URL(link);
  for (let hop = 0; hop < 4; hop++) {
    await assertPublicHost(url);
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(8_000),
      headers: { Accept: "image/jpeg,image/png,image/webp", "User-Agent": "Mindvill-Import/1.0" },
    });
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      if (!next) throw new Error("The image link redirects nowhere");
      url = new URL(next, url);
      continue;
    }
    if (!res.ok || !res.body) throw new Error(`The image site answered ${res.status}`);
    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > COVER_MAX_BYTES) throw new Error("The image is bigger than 5 MB");

    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of res.body as AsyncIterable<Uint8Array>) {
      size += chunk.byteLength;
      if (size > COVER_MAX_BYTES) throw new Error("The image is bigger than 5 MB");
      chunks.push(chunk);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const c of chunks) {
      bytes.set(c, offset);
      offset += c.byteLength;
    }
    const type = SIGNATURES.find(([, test]) => test(bytes))?.[0];
    if (!type) throw new Error("The link isn't a JPG, PNG or WebP image");
    return { bytes, contentType: type, ext: type === "image/jpeg" ? "jpg" : type.slice(6) };
  }
  throw new Error("The image link redirects too many times");
}
