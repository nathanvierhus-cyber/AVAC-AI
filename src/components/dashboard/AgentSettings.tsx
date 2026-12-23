"use client";

import { useState } from "react";
import { VoicePicker } from "@/components/onboarding/VoicePicker";
import { Button } from "@/components/ui/button";
import { sendJson, useApi } from "@/hooks/use-api";
import { cn } from "@/lib/utils";

type Cfg = { businessName: string; config: { greeting: string; transferPhone: string | null; transferRules: string; voiceId: string; voiceName: string; systemPrompt: string } };
const field = "mt-1 w-full rounded-lg border border-input bg-zinc-950 px-3 py-2 text-sm placeholder:text-zinc-600 focus-visible:outline-2 focus-visible:outline-ring";

/** The settings M.E. answers calls with. Saving also updates the live phone assistant. */
export function AgentSettings() {
  const { data, error, loading, reload } = useApi<Cfg>("/api/agent/config");
  const [d, setD] = useState<Record<string, string | null>>({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (error || !data) return <p className="text-sm text-red-300">{error ?? "Couldn't load."}</p>;

  const v = (k: keyof Cfg["config"] | "businessName") => (k in d ? d[k] : k === "businessName" ? data.businessName : data.config[k]) ?? "";
  const set = (k: string, val: string | null) => setD({ ...d, [k]: val });
  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      const body = { ...d, ...("transferPhone" in d ? { transferPhone: d.transferPhone?.trim() || null } : {}) };
      const r = await sendJson<{ phoneSync: { status: string; message?: string } }>("/api/agent/config", "PATCH", body);
      setD({}); await reload();
      setMsg({ ok: r.phoneSync.status !== "failed", text: r.phoneSync.status === "failed" ? r.phoneSync.message ?? "Saved, but the phone line wasn't updated." : r.phoneSync.status === "synced" ? "Saved. Your live phone line is updated." : "Saved." });
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "Couldn't save." }); }
    finally { setSaving(false); }
  };

  return (
    <div className="max-w-2xl space-y-5">
      <label className="block"><span className="text-sm font-medium">Business name</span><input className={field} value={v("businessName")} onChange={(e) => set("businessName", e.target.value)} maxLength={120} /></label>
      <label className="block"><span className="text-sm font-medium">How M.E. answers</span><textarea className={cn(field, "min-h-20")} value={v("greeting")} onChange={(e) => set("greeting", e.target.value)} maxLength={500} /></label>
      <label className="block"><span className="text-sm font-medium">Personality</span><textarea className={cn(field, "min-h-20")} value={v("systemPrompt")} onChange={(e) => set("systemPrompt", e.target.value)} maxLength={6000} /></label>
      <label className="block"><span className="text-sm font-medium">Phone number to transfer to</span><input className={field} value={v("transferPhone")} onChange={(e) => set("transferPhone", e.target.value)} placeholder="+13035550142" inputMode="tel" /><span className="mt-1 block text-xs text-muted-foreground">Include the country code, like +1.</span></label>
      <label className="block"><span className="text-sm font-medium">When M.E. should transfer</span><textarea className={cn(field, "min-h-20")} value={v("transferRules")} onChange={(e) => set("transferRules", e.target.value)} maxLength={2000} /></label>
      <div><span className="mb-2 block text-sm font-medium">Voice</span><VoicePicker value={v("voiceId")} sample={v("greeting")} onChange={(x) => setD({ ...d, voiceId: x.id, voiceName: x.name })} /></div>
      <div className="flex items-center gap-3"><Button onClick={save} disabled={saving || !Object.keys(d).length}>{saving ? "Saving…" : "Save changes"}</Button>{msg && <p role="status" className={cn("text-sm", msg.ok ? "text-emerald-300" : "text-amber-300")}>{msg.text}</p>}</div>
    </div>
  );
}
