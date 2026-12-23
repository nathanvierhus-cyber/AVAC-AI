import "server-only";
import { lookup } from "node:dns/promises";
import net from "node:net";

/** True for loopback, private, link-local and other non-public addresses. */
export function isPrivateAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return isPrivateAddress(v.slice(7));
  return v === "::" || v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
}

export class FetchBlockedError extends Error {}

const MAX_BYTES = 2_000_000;
const MAX_REDIRECTS = 3;

/**
 * Fetches a user-supplied public web page. Blocks private addresses (so it can't be
 * pointed at internal services), re-checks every redirect, and caps size and time.
 */
export async function fetchPublicPage(rawUrl: string): Promise<{ finalUrl: string; html: string }> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new FetchBlockedError("That doesn't look like a valid web address.");
  }
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new FetchBlockedError("Only http and https addresses are supported.");
    }
    const addrs = await lookup(url.hostname, { all: true }).catch(() => {
      throw new FetchBlockedError("We couldn't find that website.");
    });
    if (addrs.length === 0 || addrs.some((a) => isPrivateAddress(a.address))) {
      throw new FetchBlockedError("That address isn't a public website.");
    }
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
      headers: { "user-agent": "AVAC-AI-KnowledgeBot/1.0", accept: "text/html,application/xhtml+xml" },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url);
      continue;
    }
    if (!res.ok) throw new FetchBlockedError(`The website answered with an error (${res.status}).`);
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("html") && !type.includes("text")) {
      throw new FetchBlockedError("That address isn't a web page.");
    }
    const reader = res.body?.getReader();
    if (!reader) throw new FetchBlockedError("The page was empty.");
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) {
        await reader.cancel();
        break; // keep what we have; the first 2 MB is plenty
      }
      chunks.push(value);
    }
    return { finalUrl: url.toString(), html: Buffer.concat(chunks).toString("utf8") };
  }
  throw new FetchBlockedError("The website redirected too many times.");
}
