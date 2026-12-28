"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/use-api";
import { cn } from "@/lib/utils";

type Voice = { id: string; name: string; description: string; previewUrl: string | null };

/** Choose how M.E. sounds. Each voice can be played before choosing. */
export function VoicePicker({ value, sample, onChange }: { value: string; sample: string; onChange: (v: { id: string; name: string }) => void }) {
  const { data, error, loading } = useApi<{ voices: Voice[]; live: boolean }>("/api/elevenlabs/voices");
  const [playing, setPlaying] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => audio.current?.pause(), []);

  const stop = () => { audio.current?.pause(); setPlaying(null); };
  const play = async (v: Voice) => {
    stop(); setMsg(null); setLoadingId(v.id);
    try {
      let src = v.previewUrl;
      if (!src) {
        const res = await fetch("/api/elevenlabs/preview", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ voiceId: v.id, text: sample.slice(0, 400) }) });
        if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Couldn't play that voice.");
        src = URL.createObjectURL(await res.blob());
      }
      const a = new Audio(src); audio.current = a; a.onended = () => setPlaying(null);
      await a.play(); setPlaying(v.id);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Couldn't play that voice."); }
    finally { setLoadingId(null); }
  };

  if (loading) return <p className="text-sm text-muted-foreground">Loading voices…</p>;
  if (error || !data) return <p className="text-sm text-red-300">{error ?? "Couldn't load voices."}</p>;
  return (
    <div>
      {!data.live && <p className="mb-3 text-sm text-amber-300">The voice service isn&apos;t connected, so you&apos;re seeing sample voices and can&apos;t play them yet.</p>}
      <div role="radiogroup" aria-label="Voice" className="grid gap-3 sm:grid-cols-2">
        {data.voices.map((v) => {
          const on = v.id === value;
          return (
            <div key={v.id} className={cn("flex items-center gap-3 rounded-xl border p-3 transition-colors", on ? "border-emerald-500/50 bg-emerald-500/5" : "border-border bg-zinc-950/60")}>
              <button role="radio" aria-checked={on} onClick={() => onChange({ id: v.id, name: v.name })} className="min-w-0 flex-1 rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                <span className="block font-medium">{v.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{v.description || "Natural voice"}</span>
              </button>
              <Button variant="secondary" size="icon" onClick={() => (playing === v.id ? stop() : play(v))} disabled={!data.live && !v.previewUrl} aria-label={playing === v.id ? `Stop ${v.name}` : `Play ${v.name}`}>
                {loadingId === v.id ? <Loader2 className="animate-spin" /> : playing === v.id ? <Square /> : <Play />}
              </Button>
            </div>
          );
        })}
      </div>
      {msg && <p role="status" className="mt-3 text-sm text-amber-300">{msg}</p>}
    </div>
  );
}
