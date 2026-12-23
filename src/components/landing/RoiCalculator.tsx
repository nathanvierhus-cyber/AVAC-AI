"use client";

import { useId, useState } from "react";
import { AnimatedNumber } from "@/components/motion/AnimatedNumber";

const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

function Slider({ label, value, min, max, step, onChange, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (n: number) => void; format: (n: number) => string }) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm text-muted-foreground">{label}</label>
        <output htmlFor={id} className="font-mono text-sm tabular-nums text-foreground">{format(value)}</output>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 w-full accent-indigo-500" />
    </div>
  );
}

/** "What do missed calls cost you?" Plain arithmetic: missed calls × share that would book × job value. */
export function RoiCalculator() {
  const [missed, setMissed] = useState(25);
  const [value, setValue] = useState(450);
  const [rate, setRate] = useState(30);
  const monthly = missed * 4.33 * (rate / 100) * value;
  return (
    <section id="roi" className="border-y border-border/60 bg-zinc-950/50 py-24">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 lg:grid-cols-2 lg:items-center">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Every missed call is money walking to a competitor.</h2>
          <p className="mt-4 max-w-md text-muted-foreground">Move the sliders to match your business. This is what unanswered calls cost you.</p>
          <div className="mt-8 space-y-6">
            <Slider label="Calls you miss each week" value={missed} min={1} max={150} step={1} onChange={setMissed} format={(n) => String(n)} />
            <Slider label="Value of a new customer" value={value} min={50} max={5000} step={50} onChange={setValue} format={money} />
            <Slider label="Share of those callers who would have booked" value={rate} min={5} max={80} step={5} onChange={setRate} format={(n) => `${n}%`} />
          </div>
        </div>
        <div className="rounded-2xl border border-red-500/20 bg-gradient-to-br from-red-500/10 via-zinc-950 to-zinc-950 p-8">
          <p className="text-sm font-medium uppercase tracking-widest text-red-300/80">Missed call revenue loss</p>
          <p className="mt-3 text-5xl font-semibold tabular-nums tracking-tight sm:text-6xl"><AnimatedNumber value={monthly} format={money} /></p>
          <p className="mt-1 text-muted-foreground">lost every month</p>
          <p className="mt-6 border-t border-border pt-5 text-sm text-muted-foreground">
            That&apos;s <span className="font-medium text-foreground">{money(monthly * 12)}</span> a year. A Growth plan costs $249 a month.
          </p>
        </div>
      </div>
    </section>
  );
}
