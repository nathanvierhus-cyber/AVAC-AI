"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/use-api";
import { cn } from "@/lib/utils";

type Sms = { id: string; trigger: string; toNumber: string; body: string; status: string; sentAt: string };
type Call = {
  id: string; callerName: string | null; callerNumber: string; startedAt: string; durationSeconds: number; outcome: "BOOKED" | "TRANSFERRED" | "FOLLOW_UP" | "HUNG_UP";
  sentiment: string; reason: string | null; summary: string | null; recordingUrl: string | null; transcript: { role: "ai" | "caller"; text: string; at: number }[] | null;
  smsLogs: Sms[]; appointment: { service: string; scheduledFor: string } | null;
};

const OUTCOME: Record<Call["outcome"], { label: string; cls: string }> = {
  BOOKED: { label: "Booked", cls: "bg-emerald-500/15 text-emerald-300" },
  TRANSFERRED: { label: "Handed off", cls: "bg-indigo-500/15 text-indigo-300" },
  FOLLOW_UP: { label: "Follow-up needed", cls: "bg-amber-500/15 text-amber-300" },
  HUNG_UP: { label: "Hung up", cls: "bg-zinc-500/20 text-zinc-300" },
};
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const dur = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function CallsTab() {
  const [extra, setExtra] = useState<Call[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [more, setMore] = useState(false);
  const { data, error, loading } = useApi<{ calls: Call[]; nextCursor: string | null }>("/api/calls");
  const [openId, setOpenId] = useState<string | null>(null);
  const calls = [...(data?.calls ?? []), ...extra];
  const next = cursor === undefined ? data?.nextCursor ?? null : cursor;
  const open = calls.find((c) => c.id === openId) ?? null;

  const loadMore = async () => {
    if (!next) return;
    setMore(true);
    try { const r = await fetch(`/api/calls?cursor=${next}`).then((x) => x.json()); setExtra((e) => [...e, ...r.calls]); setCursor(r.nextCursor); } finally { setMore(false); }
  };

  if (loading) return <p className="text-sm text-muted-foreground">Loading calls…</p>;
  if (error) return <p className="text-sm text-red-300">{error}</p>;
  if (!calls.length) return <p className="rounded-xl border border-dashed border-border px-4 py-12 text-center text-sm text-muted-foreground">No calls yet. Make a practice call from Overview, or call your M.E. number.</p>;

  return (
    <>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="border-b border-border bg-zinc-950/80 text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-4 py-3 font-medium">Caller</th><th className="px-4 py-3 font-medium">When</th><th className="px-4 py-3 font-medium">Length</th><th className="px-4 py-3 font-medium">Outcome</th><th className="px-4 py-3 font-medium">Texts</th></tr></thead>
          <tbody className="divide-y divide-border">
            {calls.map((c) => (
              <tr key={c.id} className="hover:bg-zinc-900/50">
                <td className="px-4 py-3"><button onClick={() => setOpenId(c.id)} className="rounded text-left font-medium hover:text-indigo-300 focus-visible:outline-2 focus-visible:outline-ring">{c.callerName ?? c.callerNumber}</button>{c.callerName && <span className="block text-xs text-muted-foreground">{c.callerNumber}</span>}</td>
                <td className="px-4 py-3 text-muted-foreground">{when(c.startedAt)}</td>
                <td className="px-4 py-3 font-mono tabular-nums text-muted-foreground">{dur(c.durationSeconds)}</td>
                <td className="px-4 py-3"><span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", OUTCOME[c.outcome].cls)}>{OUTCOME[c.outcome].label}</span></td>
                <td className="px-4 py-3 text-muted-foreground">{c.smsLogs.length ? `${c.smsLogs.length} sent` : "None"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {next && <div className="mt-4 text-center"><Button variant="secondary" onClick={loadMore} disabled={more}>{more ? "Loading…" : "Show older calls"}</Button></div>}
      <CallDrawer call={open} onClose={() => setOpenId(null)} />
    </>
  );
}

function CallDrawer({ call, onClose }: { call: Call | null; onClose: () => void }) {
  const [tab, setTab] = useState<"transcript" | "followup">("transcript");
  const [lastId, setLastId] = useState<string | null>(null);
  if (call && call.id !== lastId) { setLastId(call.id); setTab("transcript"); }
  useEffect(() => {
    if (!call) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [call, onClose]);

  return (
    <AnimatePresence>
      {call && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 bg-black/60" onClick={onClose} aria-hidden />
          <motion.aside role="dialog" aria-modal="true" aria-label="Call details" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 32, stiffness: 320 }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-border bg-zinc-950">
            <header className="flex items-start justify-between border-b border-border p-5">
              <div><h2 className="font-semibold">{call.callerName ?? call.callerNumber}</h2><p className="text-sm text-muted-foreground">{when(call.startedAt)} · {dur(call.durationSeconds)}</p>
                <span className={cn("mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-medium", OUTCOME[call.outcome].cls)}>{OUTCOME[call.outcome].label}</span></div>
              <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close"><X /></Button>
            </header>
            <div role="tablist" className="flex gap-1 border-b border-border px-3 pt-2">
              {([["transcript", "Transcript"], ["followup", `Follow-Up Activity${call.smsLogs.length ? ` (${call.smsLogs.length})` : ""}`]] as const).map(([id, label]) => (
                <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={cn("-mb-px border-b-2 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring", tab === id ? "border-indigo-400 text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>{label}</button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {tab === "transcript" ? (
                <div className="space-y-4">
                  {call.summary && <p className="rounded-lg bg-zinc-900 p-3 text-sm text-zinc-300">{call.summary}</p>}
                  {call.appointment && <p className="text-sm"><span className="text-muted-foreground">Booked:</span> {call.appointment.service}, {when(call.appointment.scheduledFor)}</p>}
                  {call.recordingUrl ? <audio controls src={call.recordingUrl} className="w-full" /> : <p className="text-sm text-muted-foreground">No recording for this call.</p>}
                  <div className="space-y-2">
                    {(call.transcript ?? []).map((t, i) => (
                      <div key={i} className={cn("flex", t.role === "ai" ? "justify-start" : "justify-end")}><p className={cn("max-w-[88%] rounded-2xl px-3.5 py-2 text-sm", t.role === "ai" ? "bg-emerald-500/10 ring-1 ring-emerald-500/25" : "bg-indigo-500/15 ring-1 ring-indigo-500/25")}><span className="sr-only">{t.role === "ai" ? "M.E.: " : "Caller: "}</span>{t.text}</p></div>
                    ))}
                    {!call.transcript?.length && <p className="text-sm text-muted-foreground">No transcript for this call.</p>}
                  </div>
                </div>
              ) : call.smsLogs.length ? (
                <ol className="space-y-5">
                  {call.smsLogs.map((s) => (
                    <li key={s.id} className="flex flex-col items-end">
                      <p className="max-w-[88%] rounded-2xl rounded-br-sm bg-blue-600 px-3.5 py-2 text-sm text-white">{s.body}</p>
                      <p className="mt-1 text-xs text-muted-foreground">To {s.toNumber} · {when(s.sentAt)} · {s.status === "SIMULATED" ? "Simulated, not delivered" : s.status === "SENT" ? "Delivered" : "Failed"}</p>
                    </li>
                  ))}
                </ol>
              ) : <p className="text-sm text-muted-foreground">No texts went out for this call. Turn on follow-ups in the Follow-ups tab.</p>}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
