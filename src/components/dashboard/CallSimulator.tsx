"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Mic, MicOff, PhoneForwarded, PhoneOff, Send, X } from "lucide-react";
import { Waveform, type WaveState } from "@/components/motion/Waveform";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Turn = { role: "ai" | "caller"; text: string };
type Brain = { id: number; label: string };

// The Web Speech API isn't in TypeScript's DOM types.
type Recognition = { start(): void; stop(): void; abort(): void; lang: string; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
const getRecognition = (): (new () => Recognition) | null => {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/** A practice call with your M.E. Uses your saved settings and facts, so what you hear is what callers get. */
export function CallSimulator({ open, onClose, greeting, businessName }: { open: boolean; onClose: () => void; greeting: string; businessName: string }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [brain, setBrain] = useState<Brain[]>([]);
  const [state, setState] = useState<WaveState>("idle");
  const [level, setLevel] = useState(0);
  const [muted, setMuted] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [ended, setEnded] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [hearing, setHearing] = useState(false);

  const mutedRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recRef = useRef<Recognition | null>(null);
  const rafRef = useRef<number>(0);
  const micCleanup = useRef<(() => void) | null>(null);
  const idRef = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);
  const turnsRef = useRef<Turn[]>([]);
  const canSpeak = typeof window !== "undefined" && getRecognition() !== null;

  const addBrain = useCallback((label: string) => setBrain((b) => [...b.slice(-6), { id: ++idRef.current, label }]), []);
  const stopMic = useCallback(() => { micCleanup.current?.(); micCleanup.current = null; recRef.current?.abort(); recRef.current = null; cancelAnimationFrame(rafRef.current); setHearing(false); }, []);

  const hangUp = useCallback(() => { stopMic(); audioRef.current?.pause(); setState("idle"); setLevel(0); setEnded(true); }, [stopMic]);

  // Fresh call every time the modal opens.
  useEffect(() => {
    if (!open) return;
    const first: Turn[] = [{ role: "ai", text: greeting }];
    turnsRef.current = first;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- resetting the call when the dialog opens
    setTurns(first); setBrain([{ id: ++idRef.current, label: "Call Connected" }]); setEnded(false); setNotice(null); setDraft(""); setMuted(false); mutedRef.current = false; setState("idle");
    return () => { stopMic(); audioRef.current?.pause(); };
  }, [open, greeting, stopMic]);

  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [turns]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const playAudio = useCallback((chunks: Uint8Array<ArrayBuffer>[]) => new Promise<void>((resolve) => {
    const url = URL.createObjectURL(new Blob(chunks, { type: "audio/mpeg" }));
    const a = new Audio(url);
    a.muted = mutedRef.current;
    audioRef.current = a;
    const pulse = () => { setLevel(0.3 + 0.7 * Math.abs(Math.sin(performance.now() / 90))); rafRef.current = requestAnimationFrame(pulse); };
    const done = () => { cancelAnimationFrame(rafRef.current); URL.revokeObjectURL(url); resolve(); };
    a.onended = done; a.onerror = done;
    a.play().then(() => { setState("speaking"); pulse(); }).catch(done);
  }), []);

  const say = useCallback(async (text: string) => {
    const clean = text.trim();
    if (!clean || busy || ended) return;
    setBusy(true); setNotice(null); setDraft("");
    const history = turnsRef.current.slice(-12);
    const next = [...turnsRef.current, { role: "caller" as const, text: clean }];
    turnsRef.current = next; setTurns(next);
    setState("idle");
    try {
      const res = await fetch("/api/agent/simulate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: clean, history }) });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.error ?? "Couldn't reach M.E.");
      const reader = res.body.getReader(); const dec = new TextDecoder();
      let buf = ""; const audio: Uint8Array<ArrayBuffer>[] = []; let reply = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n"); buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line) continue;
          const ev = JSON.parse(line);
          if (ev.type === "brain") addBrain(ev.label);
          else if (ev.type === "reply") { reply = ev.text; const t = [...turnsRef.current, { role: "ai" as const, text: ev.text }]; turnsRef.current = t; setTurns(t); if (ev.intent === "request_human") addBrain("Transferring Call..."); }
          else if (ev.type === "audio") audio.push(Uint8Array.from(atob(ev.b64), (c) => c.charCodeAt(0)));
          else if (ev.type === "notice") setNotice(ev.text);
          else if (ev.type === "error") throw new Error(ev.text);
        }
      }
      if (audio.length) await playAudio(audio);
      else if (reply) { setState("speaking"); await new Promise((r) => setTimeout(r, Math.min(4000, 400 + reply.length * 38))); }
    } catch (e) { setNotice(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setBusy(false); setState("idle"); setLevel(0); }
  }, [addBrain, busy, ended, playAudio]);

  const startListening = async () => {
    const Rec = getRecognition();
    if (!Rec || busy || ended) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext(); const an = ctx.createAnalyser(); an.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(an);
      const data = new Uint8Array(an.frequencyBinCount);
      const tick = () => { an.getByteTimeDomainData(data); let peak = 0; for (const v of data) peak = Math.max(peak, Math.abs(v - 128)); setLevel(Math.min(1, peak / 60)); rafRef.current = requestAnimationFrame(tick); };
      tick();
      micCleanup.current = () => { stream.getTracks().forEach((t) => t.stop()); void ctx.close(); };
      const rec = new Rec(); rec.lang = "en-US"; rec.interimResults = false;
      let heard = "";
      rec.onresult = (e) => { heard = Array.from(e.results).map((r) => r[0].transcript).join(" "); };
      rec.onend = () => { stopMic(); setState("idle"); setLevel(0); if (heard.trim()) void say(heard); };
      rec.onerror = () => { stopMic(); setState("idle"); setNotice("Couldn't hear you. Check your microphone, or type instead."); };
      recRef.current = rec; rec.start(); setHearing(true); setState("listening");
    } catch { setNotice("Microphone access was blocked. You can type instead."); }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          <motion.div role="dialog" aria-modal="true" aria-label="Live call simulator" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
            className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-border bg-zinc-950 sm:rounded-2xl">
            <header className="flex items-center justify-between border-b border-border px-5 py-3">
              <div><h2 className="font-medium">Practice call</h2><p className="text-xs text-muted-foreground">You&apos;re calling {businessName}. M.E. answers.</p></div>
              <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close"><X /></Button>
            </header>
            <div className="grid min-h-0 flex-1 gap-0 md:grid-cols-[1fr_15rem]">
              <div className="flex min-h-0 flex-col p-5">
                <Waveform state={state} level={level} className="mb-3 shrink-0" />
                <div ref={logRef} className="min-h-40 flex-1 space-y-2 overflow-y-auto pr-1" aria-live="polite">
                  {turns.map((t, i) => (
                    <div key={i} className={cn("flex", t.role === "ai" ? "justify-start" : "justify-end")}>
                      <p className={cn("max-w-[85%] rounded-2xl px-3.5 py-2 text-sm", t.role === "ai" ? "bg-emerald-500/10 text-emerald-50 ring-1 ring-emerald-500/25" : "bg-indigo-500/15 text-indigo-50 ring-1 ring-indigo-500/25")}><span className="sr-only">{t.role === "ai" ? "M.E.: " : "You: "}</span>{t.text}</p>
                    </div>
                  ))}
                  {busy && <p className="text-xs text-muted-foreground">M.E. is thinking…</p>}
                </div>
                {notice && <p role="status" className="mt-2 text-sm text-amber-300">{notice}</p>}
                {ended ? <p className="mt-3 text-center text-sm text-muted-foreground">Call ended. Close this window or start another from the dashboard.</p> : (
                  <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); void say(draft); }}>
                    {canSpeak && <Button variant={hearing ? "danger" : "secondary"} size="icon" onClick={() => (hearing ? recRef.current?.stop() : void startListening())} disabled={busy} aria-label={hearing ? "Stop listening" : "Speak"} aria-pressed={hearing}>{hearing ? <MicOff /> : <Mic />}</Button>}
                    <label className="sr-only" htmlFor="sim-say">Type what the caller says</label>
                    <input id="sim-say" value={draft} onChange={(e) => setDraft(e.target.value)} disabled={busy} placeholder="Type what a caller would say…" maxLength={500} className="min-w-0 flex-1 rounded-lg border border-input bg-zinc-900 px-3 text-sm placeholder:text-zinc-600 focus-visible:outline-2 focus-visible:outline-ring" />
                    <Button type="submit" size="icon" disabled={busy || !draft.trim()} aria-label="Send"><Send /></Button>
                  </form>
                )}
              </div>
              <aside className="border-t border-border bg-zinc-900/40 p-4 md:border-l md:border-t-0" aria-label="M.E. brain">
                <h3 className="text-xs font-medium uppercase tracking-widest text-muted-foreground">What M.E. is doing</h3>
                <ul className="mt-3 space-y-1.5 font-mono text-xs">
                  <AnimatePresence initial={false}>
                    {brain.map((b) => <motion.li key={b.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className="rounded-md bg-zinc-950 px-2 py-1.5 text-emerald-300">[{b.label}]</motion.li>)}
                  </AnimatePresence>
                </ul>
              </aside>
            </div>
            <footer className="flex flex-wrap gap-2 border-t border-border px-5 py-3">
              <Button variant="secondary" disabled={ended} aria-pressed={muted} onClick={() => { const m = !muted; setMuted(m); mutedRef.current = m; if (audioRef.current) audioRef.current.muted = m; }}>{muted ? <MicOff /> : <Mic />} {muted ? "Unmute" : "Mute"}</Button>
              <Button variant="secondary" disabled={ended || busy} onClick={() => { addBrain("Transferring Call..."); const t = [...turnsRef.current, { role: "ai" as const, text: "Of course. Connecting you to a team member now." }]; turnsRef.current = t; setTurns(t); setTimeout(() => { addBrain("Call Transferred to Operator"); hangUp(); }, 900); }}><PhoneForwarded /> Simulate operator transfer</Button>
              <Button variant="danger" className="ml-auto" disabled={ended} onClick={hangUp}><PhoneOff /> End call</Button>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
