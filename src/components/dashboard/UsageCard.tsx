"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { sendJson } from "@/hooks/use-api";
import { Button } from "@/components/ui/button";
import { TIER_LABEL } from "@/lib/plans";
import type { AnalyticsData } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Plan name, minutes used against the plan, and the way to upgrade or manage billing. */
export function UsageCard({ plan, paused }: { plan: AnalyticsData["plan"]; paused: boolean }) {
  const unlimited = plan.minutesIncluded >= 99999;
  const pct = unlimited ? 0 : Math.min(100, (plan.minutesUsed / plan.minutesIncluded) * 100);
  const tone = pct >= 100 ? "bg-red-500" : pct >= 80 ? "bg-amber-400" : "bg-emerald-400";
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const manage = async () => {
    setBusy(true); setErr(null);
    try { const r = await sendJson<{ url: string }>("/api/stripe/portal", "POST"); window.location.href = r.url; }
    catch (e) { setErr(e instanceof Error ? e.message : "Couldn't open billing."); setBusy(false); }
  };

  return (
    <section aria-label="Plan and AI minutes" className="rounded-2xl border border-border bg-zinc-950/60 p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium uppercase tracking-widest text-muted-foreground">Plan &amp; AI minutes</h2>
          <p className="mt-2 text-xl font-semibold">{TIER_LABEL[plan.tier]}{plan.status === "TRIALING" && <span className="ml-2 rounded-full bg-indigo-500/15 px-2 py-0.5 text-xs font-medium text-indigo-300">Trial</span>}{plan.status === "PAST_DUE" && <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-xs font-medium text-red-300">Payment failed</span>}</p>
        </div>
        {plan.hasSubscription ? <Button variant="secondary" size="sm" onClick={manage} disabled={busy}>Manage billing</Button> : <Link href="/#pricing" className="inline-flex h-8 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-indigo-500">Upgrade plan</Link>}
      </div>
      <div className="mt-5">
        <div className="flex items-baseline justify-between text-sm"><span className="tabular-nums"><span className="text-2xl font-semibold">{Math.round(plan.minutesUsed)}</span> <span className="text-muted-foreground">{unlimited ? "minutes used · unlimited" : `of ${plan.minutesIncluded} minutes`}</span></span>{!unlimited && <span className="text-muted-foreground tabular-nums">{Math.round(pct)}%</span>}</div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-zinc-800" role="progressbar" aria-valuemin={0} aria-valuemax={unlimited ? 100 : plan.minutesIncluded} aria-valuenow={Math.round(plan.minutesUsed)} aria-label="AI minutes used">
          <motion.div className={cn("h-full rounded-full", tone)} initial={{ width: 0 }} animate={{ width: `${unlimited ? 4 : pct}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
        </div>
      </div>
      {paused && <p role="status" className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">M.E. is paused because you&apos;ve used all your minutes. Upgrade to start answering calls again.</p>}
      {!paused && !unlimited && pct >= 80 && <p className="mt-4 text-sm text-amber-300">You&apos;re close to your limit. M.E. pauses when the minutes run out.</p>}
      {err && <p role="alert" className="mt-3 text-sm text-red-300">{err}</p>}
    </section>
  );
}
