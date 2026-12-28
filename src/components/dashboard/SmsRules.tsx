"use client";

import { useState } from "react";
import { MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendJson, useApi } from "@/hooks/use-api";
import { renderSms, SMS_PLACEHOLDERS, SMS_TRIGGERS, TRIGGER_META, type SmsTriggerKey } from "@/lib/sms";
import { cn } from "@/lib/utils";

type Rule = { trigger: SmsTriggerKey; body: string; enabled: boolean };
type Cfg = { businessName: string; config: { calendarLink: string | null; smsFollowUpEnabled: boolean }; smsTemplates: Rule[] };

/** One rule per outcome: when it fires, what the text says, and a live preview. */
export function SmsRules() {
  const { data, error, loading, reload } = useApi<Cfg>("/api/agent/config");
  const [draft, setDraft] = useState<Record<string, Partial<Rule>>>({});
  const [calendar, setCalendar] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (error || !data) return <p className="text-sm text-red-300">{error ?? "Couldn't load."}</p>;

  const rule = (t: SmsTriggerKey): Rule => {
    const saved = data.smsTemplates.find((r) => r.trigger === t) ?? { trigger: t, body: TRIGGER_META[t].defaultBody, enabled: true };
    return { ...saved, ...draft[t] };
  };
  const cal = calendar ?? data.config.calendarLink ?? "";
  const dirty = Object.keys(draft).length > 0 || calendar !== null;

  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      await sendJson("/api/agent/config", "PATCH", {
        calendarLink: cal.trim() || null,
        smsTemplates: SMS_TRIGGERS.filter((t) => draft[t]).map((t) => { const r = rule(t); return { trigger: t, body: r.body, enabled: r.enabled }; }),
      });
      setDraft({}); setCalendar(null); await reload(); setMsg({ ok: true, text: "Saved." });
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "Couldn't save." }); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">M.E. texts callers after the call. Texts are recorded here and shown in each call&apos;s Follow-Up tab. Real delivery needs an SMS provider, which isn&apos;t connected yet.</p>
      <label className="block">
        <span className="text-sm font-medium">Booking link</span>
        <input value={cal} onChange={(e) => setCalendar(e.target.value)} placeholder="https://cal.com/yourbusiness" inputMode="url" className="mt-1 w-full rounded-lg border border-input bg-zinc-950 px-3 py-2 text-sm placeholder:text-zinc-600 focus-visible:outline-2 focus-visible:outline-ring" />
        <span className="mt-1 block text-xs text-muted-foreground">Used for {"{{calendar_link}}"} in your texts.</span>
      </label>
      {SMS_TRIGGERS.map((t) => {
        const r = rule(t);
        return (
          <section key={t} className={cn("rounded-xl border border-border bg-zinc-950/60 p-4", !r.enabled && "opacity-70")}>
            <div className="flex items-start justify-between gap-3">
              <div><h3 className="font-medium">{TRIGGER_META[t].label}</h3><p className="text-sm text-muted-foreground">{TRIGGER_META[t].when}</p></div>
              <button role="switch" aria-checked={r.enabled} aria-label={`Send text when ${TRIGGER_META[t].label.toLowerCase()}`} onClick={() => setDraft({ ...draft, [t]: { ...draft[t], enabled: !r.enabled } })}
                className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", r.enabled ? "bg-emerald-500" : "bg-zinc-700")}>
                <span className={cn("absolute top-0.5 size-4 rounded-full bg-white transition-all", r.enabled ? "left-[18px]" : "left-0.5")} />
              </button>
            </div>
            <label className="mt-3 block"><span className="sr-only">Text message for {TRIGGER_META[t].label}</span>
              <textarea value={r.body} maxLength={480} onChange={(e) => setDraft({ ...draft, [t]: { ...draft[t], body: e.target.value } })} className="min-h-20 w-full rounded-lg border border-input bg-zinc-950 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring" />
            </label>
            <p className="mt-1 text-xs text-muted-foreground">You can use {SMS_PLACEHOLDERS.join(" ")}</p>
            <div className="mt-3 flex gap-2 text-sm"><MessageSquareText className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <p className="rounded-2xl rounded-tl-sm bg-blue-600/90 px-3 py-2 text-white">{renderSms(r.body, { name: "Alex Morgan", business: data.businessName, calendarLink: cal })}</p></div>
          </section>
        );
      })}
      <div className="flex items-center gap-3"><Button onClick={save} disabled={!dirty || saving}>{saving ? "Saving…" : "Save follow-up rules"}</Button>{msg && <p role="status" className={cn("text-sm", msg.ok ? "text-emerald-300" : "text-red-300")}>{msg.text}</p>}</div>
    </div>
  );
}
