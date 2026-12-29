import "server-only";
import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { pipeline, type Readable } from "node:stream";
import zlib from "node:zlib";

// BlockList also applies the IPv4 rules to IPv4-mapped IPv6, in dotted or hex form.
const blocked = new net.BlockList();
for (const [prefix, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16], ["224.0.0.0", 3],
] as const) blocked.addSubnet(prefix, bits, "ipv4");
for (const [prefix, bits] of [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const) {
  blocked.addSubnet(prefix, bits, "ipv6");
}

/** True for loopback, private, link-local and other non-public addresses (and anything that isn't an IP). */
export function isPrivateAddress(ip: string): boolean {
  const family = net.isIP(ip);
  return family === 0 || blocked.check(ip, family === 4 ? "ipv4" : "ipv6");
}

export class FetchBlockedError extends Error {}

const MAX_BYTES = 2_000_000;
const MAX_REDIRECTS = 3;

/** GET that connects only to the already-validated address, so DNS can't change between check and use. */
function requestPinned(url: URL, address: string, family: number, signal: AbortSignal): Promise<http.IncomingMessage> {
  const pinned: net.LookupFunction = (_hostname, options, callback) => {
    if (options.all) callback(null, [{ address, family }]);
    else callback(null, address, family);
  };
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    client
      .request(url, {
        agent: false, // never reuse a socket opened for an earlier check
        lookup: pinned,
        signal,
        headers: { "user-agent": "AVAC-AI-KnowledgeBot/1.0", accept: "text/html,application/xhtml+xml", "accept-encoding": "gzip, deflate, br" },
      }, resolve)
      .on("error", reject)
      .end();
  });
}

const UNREACHABLE = new Set(["ECONNREFUSED", "ENETUNREACH", "EHOSTUNREACH", "EADDRNOTAVAIL"]);

/**
 * Connects to the first address that answers. IPv4 goes first because many hosts have no IPv6
 * route out. Every address was already checked as public, so falling back stays pinned.
 */
async function requestFirstReachable(url: URL, addrs: Array<{ address: string; family: number }>) {
  const ordered = [...addrs].sort((a, b) => a.family - b.family).slice(0, 3);
  let lastError: unknown;
  for (const addr of ordered) {
    try {
      return await requestPinned(url, addr.address, addr.family, AbortSignal.timeout(10_000));
    } catch (e) {
      lastError = e;
      const code = e instanceof Error && "code" in e ? String(e.code) : "";
      if (!UNREACHABLE.has(code)) throw e;
    }
  }
  throw lastError;
}

/** The response body, decompressed if the server compressed it. */
function decodedBody(res: http.IncomingMessage): Readable {
  const encoding = res.headers["content-encoding"]?.toLowerCase();
  const decoder =
    encoding === "br" ? zlib.createBrotliDecompress()
    : encoding === "gzip" || encoding === "deflate" ? zlib.createUnzip()
    : null;
  if (!decoder) return res;
  pipeline(res, decoder, () => {}); // errors surface when the decoder is read
  return decoder;
}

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
    if (url.username || url.password) throw new FetchBlockedError("Addresses with a username or password aren't supported.");
    const host = url.hostname.replace(/^\[|\]$/g, ""); // IPv6 literals come bracketed
    const addrs = await lookup(host, { all: true }).catch(() => {
      throw new FetchBlockedError("We couldn't find that website.");
    });
    if (addrs.length === 0 || addrs.some((a) => isPrivateAddress(a.address))) {
      throw new FetchBlockedError("That address isn't a public website.");
    }
    const res = await requestFirstReachable(url, addrs);
    try {
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400 && res.headers.location) {
        url = new URL(res.headers.location, url);
        continue;
      }
      if (status < 200 || status >= 300) throw new FetchBlockedError(`The website answered with an error (${status}).`);
      const type = res.headers["content-type"] ?? "";
      if (!type.includes("html") && !type.includes("text")) {
        throw new FetchBlockedError("That address isn't a web page.");
      }
      const chunks: Buffer[] = [];
      let total = 0;
      for await (const value of decodedBody(res) as AsyncIterable<Buffer>) {
        total += value.byteLength;
        if (total > MAX_BYTES) break; // keep what we have; the first 2 MB is plenty
        chunks.push(value);
      }
      return { finalUrl: url.toString(), html: Buffer.concat(chunks).toString("utf8") };
    } finally {
      res.destroy();
    }
  }
  throw new FetchBlockedError("The website redirected too many times.");
}
