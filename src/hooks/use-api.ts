"use client";

import { useCallback, useEffect, useState } from "react";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? "Something went wrong. Try again.");
  return body as T;
}
const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");

/** Fetches JSON from our own API and exposes loading, error and a reload function. */
export function useApi<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    getJson<T>(url)
      .then((d) => { if (live) { setData(d); setError(null); } })
      .catch((e) => { if (live) setError(message(e)); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [url]);

  const reload = useCallback(async () => {
    try { setData(await getJson<T>(url)); setError(null); } catch (e) { setError(message(e)); }
  }, [url]);

  return { data, error, loading, reload, setData };
}

/** Sends JSON and returns the parsed body, or throws an Error with a message fit to show the user. */
export async function sendJson<T>(url: string, method: "POST" | "PATCH" | "DELETE", body?: unknown): Promise<T> {
  const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const out = await res.json().catch(() => null);
  if (!res.ok) throw new Error(out?.error ?? "Something went wrong. Try again.");
  return out as T;
}
