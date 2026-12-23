"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Phone, Play, RotateCcw } from "lucide-react";
import { Waveform, type WaveState } from "@/components/motion/Waveform";
import { buttonClass, Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Line = { who: "caller" | "ai"; text: string };
const DEMOS: Record<string, { label: string; business: string; lines: Line[] }> = {
  dental: {
    label: "Dental", business: "Summit Family Dental",
    lines: [
      { who: "ai", text: "Thank you for calling Summit Family Dental, you're speaking with M.E., our virtual assistant. How can I help you today?" },
      { who: "caller", text: "Hi, my son chipped a tooth playing soccer. Can he be seen today?" },
      { who: "ai", text: "I'm sorry to hear that. I have 3:30 this afternoon with Dr. Patel. Can I get his name and your number?" },
      { who: "caller", text: "Sure, it's Max Rivera, 303-555-0142." },
      { who: "ai", text: "You're booked for 3:30 today. I'm texting you the address and a reminder now." },
    ],
  },
  hvac: {
    label: "HVAC", business: "Northside Heating & Air",
    lines: [
      { who: "ai", text: "Thank you for calling Northside Heating and Air, you're speaking with M.E., our virtual assistant. How can I help you today?" },
      { who: "caller", text: "Our furnace quit and it's freezing. It's 11 at night." },
      { who: "ai", text: "That sounds urgent. I'm sending this to our on-call technician now. Is the address on Elm Street?" },
      { who: "caller", text: "Yes, 214 Elm." },
      { who: "ai", text: "Got it. Marcus will call you within fifteen minutes. I've texted you a confirmation." },
    ],
  },
  legal: {
    label: "Law firm", business: "Alvarez & Cole Law",
    lines: [
      { who: "ai", text: "Thank you for calling Alvarez and Cole Law, you're speaking with M.E., our virtual assistant. How can I help you today?" },
      { who: "caller", text: "I was in a car accident last week and I need to talk to someone." },
      { who: "ai", text: "I'm sorry you went through that. I can set up a free consultation. Are you free tomorrow morning?" },
      { who: "caller", text: "Ten o'clock works." },
      { who: "ai", text: "You're on the calendar for ten. An attorney will call you, and I've texted you what to have ready." },
    ],
  },
  salon: {
    label: "Salon", business: "Golden Hour Salon",
    lines: [
      { who: "ai", text: "Thank you for calling Golden Hour Salon, you're speaking with M.E., our virtual assistant. How can I help you today?" },
      { who: "caller", text: "Do you have anything Saturday for a balayage?" },
      { who: "ai", text: "I do: 10:00 with Jess or 1:15 with Priya. Which suits you?" },
      { who: "caller", text: "1:15 please." },
      { who: "ai", text: "Booked with Priya at 1:15 on Saturday. A reminder text is on its way." },
    ],
  },
};

const DEMO_PHONE = process.env.NEXT_PUBLIC_DEMO_PHONE;

function Demo() {
  const reduce = useReducedMotion();
  const [industry, setIndustry] = useState("dental");
  const [shown, setShown] = useState(0); // lines revealed
  const [typed, setTyped] = useState(0); // characters of the line being spoken
  const [running, setRunning] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const demo = DEMOS[industry];

  const stop = useCallback(() => { clearTimeout(timer.current); setRunning(false); }, []);
  useEffect(() => stop, [stop]);

  const choose = (id: string) => { stop(); setIndustry(id); setShown(0); setTyped(0); };

  const play = () => {
    clearTimeout(timer.current);
    if (reduce) { setShown(demo.lines.length); setTyped(0); setRunning(false); return; }
    setShown(0); setTyped(0); setRunning(true);
    let line = 0, ch = 0;
    const tick = () => {
      const text = demo.lines[line].text;
      ch += 2;
      if (ch >= text.length) {
        setShown(line + 1); setTyped(0);
        line++; ch = 0;
        if (line >= demo.lines.length) { setRunning(false); return; }
        timer.current = setTimeout(tick, 650);
      } else {
        setShown(line); setTyped(ch);
        timer.current = setTimeout(tick, 32);
      }
    };
    timer.current = setTimeout(tick, 300);
  };

  const current = running ? demo.lines[Math.min(shown, demo.lines.length - 1)] : null;
  const wave: WaveState = !current ? "idle" : current.who === "ai" ? "speaking" : "listening";
  const level = running ? 0.35 + 0.65 * Math.abs(Math.sin(typed * 0.55)) : 0;

  return (
    <div className="mx-auto w-full max-w-2xl rounded-2xl border border-border bg-zinc-950/70 p-5 shadow-2xl shadow-indigo-950/20 backdrop-blur sm:p-7">
      <div role="tablist" aria-label="Choose an industry" className="mb-5 flex flex-wrap gap-1.5">
        {Object.entries(DEMOS).map(([id, d]) => (
          <button key={id} role="tab" aria-selected={industry === id} onClick={() => choose(id)}
            className={cn("rounded-full px-3.5 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring",
              industry === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-zinc-800 hover:text-foreground")}>
            {d.label}
          </button>
        ))}
      </div>
      <p className="mb-1 text-xs uppercase tracking-widest text-muted-foreground">Incoming call to</p>
      <p className="mb-4 text-lg font-medium">{demo.business}</p>
      <Waveform state={wave} level={level} className="mb-4" />
      <div className="min-h-[15rem] space-y-2.5" aria-live="polite">
        {demo.lines.slice(0, shown).map((l, i) => <Bubble key={i} line={l} />)}
        {running && shown < demo.lines.length && typed > 0 && <Bubble line={{ ...demo.lines[shown], text: demo.lines[shown].text.slice(0, typed) }} typing />}
        {!running && shown === 0 && <p className="pt-10 text-center text-sm text-muted-foreground">Press play to hear how M.E. handles a {demo.label.toLowerCase()} call.</p>}
      </div>
      <div className="mt-5 flex items-center justify-between gap-3">
        <Button onClick={running ? stop : play} variant={running ? "secondary" : "success"}>
          {running ? <><RotateCcw /> Stop</> : shown >= demo.lines.length ? <><RotateCcw /> Replay</> : <><Play /> Play demo</>}
        </Button>
        <p className="text-xs text-muted-foreground">Sample conversation. Your M.E. will sound like the voice you pick.</p>
      </div>
    </div>
  );
}

function Bubble({ line, typing }: { line: Line; typing?: boolean }) {
  const ai = line.who === "ai";
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={cn("flex", ai ? "justify-start" : "justify-end")}>
      <p className={cn("max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed", ai ? "rounded-bl-sm bg-emerald-500/10 text-emerald-50 ring-1 ring-emerald-500/25" : "rounded-br-sm bg-indigo-500/15 text-indigo-50 ring-1 ring-indigo-500/25")}>
        <span className="sr-only">{ai ? "M.E.: " : "Caller: "}</span>{line.text}{typing && <span className="ml-0.5 inline-block h-3.5 w-px animate-pulse bg-current align-middle" />}
      </p>
    </motion.div>
  );
}

export function HeroDemo() {
  return (
    <section id="demo" className="relative overflow-hidden px-5 pb-20 pt-16 sm:pt-24">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(60%_60%_at_50%_0%,rgba(99,102,241,0.22),transparent)]" />
      <div className="relative mx-auto max-w-4xl text-center">
        <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-6xl">
          Never Miss Another Lead.{" "}
          <span className="bg-gradient-to-r from-indigo-400 to-emerald-400 bg-clip-text text-transparent">Have Them Talk to M.E.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg text-muted-foreground">
          Maintaining Efficiency is your 24/7 AI receptionist powered by ultra-realistic ElevenLabs voices. It answers calls, qualifies leads, and books appointments while you focus on your business.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href={DEMO_PHONE ? `tel:${DEMO_PHONE}` : "#demo"} className={buttonClass({ size: "lg" })}><Phone /> Call M.E. Live</Link>
          <Link href="/onboarding" className={buttonClass({ variant: "secondary", size: "lg" })}>Test M.E. Now</Link>
        </div>
      </div>
      <div className="relative mx-auto mt-14 max-w-2xl">
        <h2 className="mb-5 text-center text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">Hear M.E. in Action</h2>
        <Demo />
      </div>
    </section>
  );
}
