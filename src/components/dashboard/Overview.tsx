"use client";

import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Headphones, PhoneIncoming, CalendarCheck, PhoneForwarded } from "lucide-react";
import { AnimatedNumber } from "@/components/motion/AnimatedNumber";
import { PhoneClaim } from "@/components/onboarding/PhoneClaim";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/use-api";
import type { AnalyticsData } from "@/lib/types";
import { CallSimulator } from "./CallSimulator";
import { RoiWidget } from "./RoiWidget";
import { UsageCard } from "./UsageCard";

const num = (n: number) => Math.round(n).toLocaleString("en-US");
const usd = (c: number) => `$${Math.round(c / 100).toLocaleString("en-US")}`;

export function Overview({ justSubscribed }: { justSubscribed: boolean }) {
  const { data, error, loading, reload } = useApi<AnalyticsData>("/api/analytics");
  const [sim, setSim] = useState(false);
  const [claimed, setClaimed] = useState<string | null>(null);

  if (loading) return <p className="text-sm text-muted-foreground">Loading your numbers…</p>;
  if (error || !data) return <p role="alert" className="text-sm text-red-300">{error ?? "Couldn't load your dashboard."}</p>;
  const phone = claimed ?? data.agent.phoneNumber;
  const kpis = [
    { icon: PhoneIncoming, label: "Calls Intercepted by M.E.", value: data.totalCalls, fmt: num },
    { icon: CalendarCheck, label: "Appointments Booked by M.E.", value: data.booked, fmt: num },
    { icon: PhoneForwarded, label: "Handed Off to You", value: data.handedOff, fmt: num },
    { icon: Headphones, label: "Pipeline from bookings", value: data.pipelineCents, fmt: usd },
  ];

  return (
    <div className="space-y-6">
      {justSubscribed && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">You&apos;re subscribed. Your 7-day free trial has started. Plan details can take a few seconds to update.</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold tracking-tight">{data.agent.businessName}</h1><p className="text-sm text-muted-foreground">Last {data.periodDays} days · M.E. is {data.agent.status === "LIVE" ? "live" : data.agent.status === "PAUSED" ? "paused" : "not live yet"}</p></div>
        <Button onClick={() => setSim(true)}><Headphones /> Practice call</Button>
      </div>
      <RoiWidget key={JSON.stringify(data.assumptions)} data={data} onSaved={reload} />
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map(({ icon: Icon, label, value, fmt }) => (
          <div key={label} className="rounded-2xl border border-border bg-zinc-950/60 p-5">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="size-4" aria-hidden />{label}</dt>
            <dd className="mt-2 text-3xl font-semibold tabular-nums tracking-tight"><AnimatedNumber value={value} format={fmt} /></dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <section aria-label="Calls per day" className="rounded-2xl border border-border bg-zinc-950/60 p-5">
          <h2 className="mb-4 text-sm font-medium text-muted-foreground">Calls per day</h2>
          <div className="h-60" role="img" aria-label={`Area chart of calls per day over the last ${data.periodDays} days. ${data.totalCalls} calls in total.`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.perDay} margin={{ left: -20, right: 4, top: 4 }}>
                <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6366f1" stopOpacity={0.45} /><stop offset="100%" stopColor="#6366f1" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid stroke="#27272a" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} stroke="#71717a" fontSize={11} tickLine={false} minTickGap={24} />
                <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ background: "#18181b", border: "1px solid #27272a", borderRadius: 8 }} labelStyle={{ color: "#a1a1aa" }} />
                <Area type="monotone" dataKey="calls" name="Calls" stroke="#6366f1" strokeWidth={2} fill="url(#g)" />
                <Area type="monotone" dataKey="booked" name="Booked" stroke="#10b981" strokeWidth={2} fill="none" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <UsageCard plan={data.plan} paused={data.agent.status === "PAUSED"} />
      </div>
      <PhoneClaim number={phone} onClaimed={(n) => { setClaimed(n); void reload(); }} />
      <CallSimulator open={sim} onClose={() => setSim(false)} greeting={data.agent.greeting} businessName={data.agent.businessName} />
    </div>
  );
}
