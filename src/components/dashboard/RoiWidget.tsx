"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Clock, Moon, PiggyBank, SlidersHorizontal, X } from "lucide-react";
import { AnimatedNumber } from "@/components/motion/AnimatedNumber";
import { Button } from "@/components/ui/button";
import { sendJson } from "@/hooks/use-api";
import { computeRoi, type RoiAssumptions } from "@/lib/roi";
import type { AnalyticsData } from "@/lib/types";

const usd = (cents: number) => `$${Math.round(cents / 100).toLocaleString("en-US")}`;
const hrs = (h: number) => `${h.toFixed(1)} hrs`;

/** The headline card: what M.E. saved you this month. Assumptions are editable and update the numbers live. */
export function RoiWidget({ data, onSaved }: { data: AnalyticsData; onSaved: () => void }) {
  const saved = data.assumptions as RoiAssumptions;
  const [a, setA] = useState<RoiAssumptions>(saved);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const r = computeRoi(data.roi, a);

  const save = async () => {
    setSaving(true); setErr(null);
    try {
      await sendJson("/api/agent/config", "PATCH", { roiHourlyRateCents: a.hourlyRateCents, roiCustomerLtvCents: a.customerLtvCents, roiAdminMinutesPerBooking: a.adminMinutesPerBooking });
      setOpen(false); onSaved();
    } catch (e) { setErr(e instanceof Error ? e.message : "Couldn't save."); }
    finally { setSaving(false); }
  };

  const stats = [
    { icon: Clock, label: "Receptionist hours saved", node: <AnimatedNumber value={r.hoursSaved} format={hrs} /> },
    { icon: PiggyBank, label: "Payroll saved", node: <AnimatedNumber value={r.payrollSavedCents} format={usd} /> },
    { icon: Moon, label: "After-hours revenue captured", node: <AnimatedNumber value={r.afterHoursRevenueCents} format={usd} />, sub: `${r.afterHoursBookings} booked outside business hours` },
  ];

  return (
    <section aria-label="Return on investment" className="relative rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-600/25 via-zinc-950 to-emerald-600/15 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium uppercase tracking-widest text-indigo-200/80">What M.E. saved you</h2>
          <p className="text-xs text-muted-foreground">Last {data.periodDays} days</p>
        </div>
        <div className="relative">
          <Button variant="secondary" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="dialog"><SlidersHorizontal /> Configure ROI assumptions</Button>
          {open && (
            <motion.div role="dialog" aria-label="ROI assumptions" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="absolute right-0 z-20 mt-2 w-80 rounded-xl border border-border bg-popover p-4 shadow-2xl">
              <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-medium">Your numbers</h3><button onClick={() => { setA(saved); setOpen(false); }} aria-label="Close" className="text-muted-foreground hover:text-foreground"><X className="size-4" /></button></div>
              <Field label="Receptionist hourly wage" value={a.hourlyRateCents / 100} min={8} max={80} step={1} fmt={(v) => `$${v}`} onChange={(v) => setA({ ...a, hourlyRateCents: v * 100 })} />
              <Field label="Value of one new customer (LTV)" value={a.customerLtvCents / 100} min={50} max={10000} step={50} fmt={(v) => `$${v.toLocaleString()}`} onChange={(v) => setA({ ...a, customerLtvCents: v * 100 })} />
              <Field label="Admin time saved per booking" value={a.adminMinutesPerBooking} min={0} max={30} step={1} fmt={(v) => `${v} min`} onChange={(v) => setA({ ...a, adminMinutesPerBooking: v })} />
              {err && <p role="alert" className="mb-2 text-sm text-red-300">{err}</p>}
              <div className="flex gap-2"><Button size="sm" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button><Button size="sm" variant="ghost" onClick={() => { setA(saved); setOpen(false); }}>Cancel</Button></div>
            </motion.div>
          )}
        </div>
      </div>
      <dl className="mt-6 grid gap-6 sm:grid-cols-3">
        {stats.map(({ icon: Icon, label, node, sub }) => (
          <div key={label}>
            <dt className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="size-4 text-indigo-300" aria-hidden />{label}</dt>
            <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-tight sm:text-4xl">{node}</dd>
            {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
          </div>
        ))}
      </dl>
    </section>
  );
}

function Field({ label, value, min, max, step, fmt, onChange }: { label: string; value: number; min: number; max: number; step: number; fmt: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <label className="mb-3 block">
      <span className="flex justify-between text-sm"><span className="text-muted-foreground">{label}</span><span className="font-mono tabular-nums">{fmt(value)}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1.5 w-full accent-indigo-500" />
    </label>
  );
}
