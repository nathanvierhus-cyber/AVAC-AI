"use client";

import { motion } from "framer-motion";
import { CalendarCheck, Mic, PhoneForwarded, BookOpen, MessageSquareText } from "lucide-react";
import { cn } from "@/lib/utils";

const VOICES = ["Rachel", "Drew", "Sarah", "Antoni"];

function Card({ className, title, body, icon: Icon, children }: { className?: string; title: string; body: string; icon: typeof Mic; children?: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.45 }}
      className={cn("flex flex-col rounded-2xl border border-border bg-zinc-950/60 p-6", className)}>
      <Icon className="mb-4 size-5 text-indigo-400" aria-hidden />
      <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
      {children && <div className="mt-5 flex-1">{children}</div>}
    </motion.div>
  );
}

export function BentoFeatures() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-5 py-24">
      <h2 className="max-w-xl text-3xl font-semibold tracking-tight sm:text-4xl">Set up in an afternoon. Works every night.</h2>
      <div className="mt-12 grid gap-4 md:grid-cols-6">
        <Card className="md:col-span-3" icon={BookOpen} title="Train M.E. in 3 Minutes" body="Paste your website or drop in a price list. M.E. reads it and learns your services, prices and policies. You review every fact before it goes live.">
          <ul className="space-y-1.5 text-sm">
            {["Cleanings start at $120", "Open Mon to Fri, 8 to 5", "We accept most major insurance"].map((t) => (
              <li key={t} className="rounded-lg border border-border bg-zinc-900/60 px-3 py-2 text-zinc-300">{t}</li>
            ))}
          </ul>
        </Card>
        <Card className="md:col-span-3" icon={Mic} title="Give M.E. a Voice" body="Pick from ultra-realistic ElevenLabs voices and hear each one before you commit. Change it any time.">
          <div className="flex flex-wrap gap-2">
            {VOICES.map((v, i) => (
              <span key={v} className={cn("rounded-full border px-3 py-1.5 text-sm", i === 0 ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200" : "border-border text-muted-foreground")}>{v}</span>
            ))}
          </div>
        </Card>
        <Card className="md:col-span-2" icon={CalendarCheck} title="Let M.E. Fill Your Calendar" body="Callers book while they're still on the line. No phone tag, no voicemail." />
        <Card className="md:col-span-2" icon={PhoneForwarded} title="Hands off when it matters" body="Emergencies, upset callers and tricky questions go straight to your phone." />
        <Card className="md:col-span-2" icon={MessageSquareText} title="Texts every caller back" body="A confirmation after a booking, a nudge after a hang-up. Written by you." />
      </div>
    </section>
  );
}
