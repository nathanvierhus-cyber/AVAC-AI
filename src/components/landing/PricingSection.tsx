"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { ANNUAL_DISCOUNT, PLANS, annualMonthly } from "@/lib/pricing";
import { cn } from "@/lib/utils";

export function PricingSection() {
  const [annual, setAnnual] = useState(false);
  return (
    <section id="pricing" className="mx-auto max-w-6xl px-5 py-24">
      <div className="text-center">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Pricing that&apos;s cheaper than one missed customer</h2>
        <p className="mt-3 text-muted-foreground">Every plan starts with a 7-day free trial. Cancel any time.</p>
        <div className="mt-8 inline-flex items-center gap-1 rounded-full border border-border bg-zinc-950 p-1" role="group" aria-label="Billing period">
          {[false, true].map((a) => (
            <button key={String(a)} aria-pressed={annual === a} onClick={() => setAnnual(a)}
              className={cn("rounded-full px-4 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring", annual === a ? "bg-zinc-800 text-foreground" : "text-muted-foreground hover:text-foreground")}>
              {a ? "Annual" : "Monthly"}
            </button>
          ))}
          <span className="mr-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300">Save {ANNUAL_DISCOUNT * 100}%</span>
        </div>
      </div>
      <div className="mt-12 grid gap-5 lg:grid-cols-3 lg:items-stretch">
        {PLANS.map((p, i) => {
          const hl = "highlight" in p && p.highlight;
          const price = annual ? annualMonthly(p.monthly) : p.monthly;
          return (
            <motion.div key={p.id} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }}
              className={cn("relative flex flex-col rounded-2xl border p-7", hl ? "border-indigo-500/60 bg-gradient-to-b from-indigo-500/10 to-zinc-950 shadow-xl shadow-indigo-950/30 lg:-my-3 lg:py-10" : "border-border bg-zinc-950/60")}>
              {hl && <span className="absolute -top-3 left-7 rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">Most popular</span>}
              <h3 className="text-lg font-semibold">{p.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{p.tagline}</p>
              <p className="mt-6 flex items-baseline gap-1"><span className="text-4xl font-semibold tabular-nums tracking-tight">${price}</span><span className="text-sm text-muted-foreground">/ month</span></p>
              <p className="h-5 text-xs text-muted-foreground">{annual ? `Billed $${price * 12} a year` : "Billed monthly"}</p>
              <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                {p.features.map((f) => <li key={f} className="flex gap-2.5 text-zinc-300"><Check className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden />{f}</li>)}
              </ul>
              <Link href={`/onboarding?plan=${p.id}&cycle=${annual ? "annual" : "monthly"}`} className={buttonClass({ variant: hl ? "primary" : "secondary", size: "lg" }, "mt-8")}>Start free trial</Link>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
