"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Copy, Loader2, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendJson } from "@/hooks/use-api";

const pretty = (n: string) => { const d = n.replace(/\D/g, "").slice(-10); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : n; };

/** Claim the phone number callers will dial. Buying a number only happens when the owner clicks the button. */
export function PhoneClaim({ number, onClaimed }: { number: string | null; onClaimed: (n: string) => void }) {
  const [area, setArea] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const claim = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { const r = await sendJson<{ number: string }>("/api/voice/provision-number", "POST", { areaCode: area }); onClaimed(r.number); }
    catch (x) { setErr(x instanceof Error ? x.message : "Couldn't get a number."); }
    finally { setBusy(false); }
  };

  if (number) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6">
        <p className="flex items-center gap-2 text-sm text-emerald-300"><span className="size-2 rounded-full bg-emerald-400" aria-hidden /> M.E. answers this number</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="font-mono text-3xl font-semibold tracking-tight">{pretty(number)}</p>
          <Button variant="secondary" size="sm" onClick={async () => { await navigator.clipboard.writeText(number).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1800); }}>{copied ? <><Check /> Copied</> : <><Copy /> Copy</>}</Button>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">Call it to hear M.E., then forward your business line to it.</p>
      </motion.div>
    );
  }
  return (
    <form onSubmit={claim} className="rounded-2xl border border-border bg-zinc-950/60 p-6">
      <h3 className="flex items-center gap-2 font-medium"><Phone className="size-4 text-indigo-400" aria-hidden /> Claim your AI phone number</h3>
      <p className="mt-1 text-sm text-muted-foreground">Pick an area code. We&apos;ll get you a local number and connect it to M.E.</p>
      <div className="mt-4 flex gap-2">
        <label className="sr-only" htmlFor="area">Area code</label>
        <input id="area" value={area} onChange={(e) => setArea(e.target.value.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" placeholder="303" autoComplete="off" className="w-28 rounded-lg border border-input bg-zinc-950 px-3 py-2 font-mono text-sm placeholder:text-zinc-600 focus-visible:outline-2 focus-visible:outline-ring" />
        <Button type="submit" disabled={busy || area.length !== 3}>{busy ? <><Loader2 className="animate-spin" /> Getting your number…</> : "Claim number"}</Button>
      </div>
      {err && <p role="alert" className="mt-3 text-sm text-red-300">{err}</p>}
    </form>
  );
}
