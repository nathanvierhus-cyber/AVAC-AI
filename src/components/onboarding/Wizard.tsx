"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Show } from "@clerk/nextjs";
import { ArrowLeft, ArrowRight, Check, Headphones } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { CallSimulator } from "@/components/dashboard/CallSimulator";
import { Button, buttonClass } from "@/components/ui/button";
import { sendJson, useApi } from "@/hooks/use-api";
import { cn } from "@/lib/utils";
import { KnowledgeManager } from "./KnowledgeManager";
import { PhoneClaim } from "./PhoneClaim";
import { VoicePicker } from "./VoicePicker";

type Cfg = { businessName: string; config: { greeting: string; transferPhone: string | null; transferRules: string; voiceId: string; assignedPhoneNumber?: string | null } };
type Plan = "starter" | "growth" | "agency";
const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
const STEPS = ["Introduce M.E. to Your Business", "Choose How M.E. Sounds", "Tell M.E. When to Transfer to You"] as const;
const PLAN_NAME: Record<Plan, string> = { starter: "Starter", growth: "Growth", agency: "Agency" };
const field = "mt-1 w-full rounded-lg border border-input bg-zinc-950 px-3 py-2 text-sm placeholder:text-zinc-600 focus-visible:outline-2 focus-visible:outline-ring";

export function Wizard({ plan, cycle }: { plan: Plan; cycle: "monthly" | "annual" }) {
  if (!hasClerk) return <WizardBody plan={plan} cycle={cycle} />;
  return (
    <>
      <Show when="signed-out"><SignUpGate plan={plan} cycle={cycle} /></Show>
      <Show when="signed-in"><WizardBody plan={plan} cycle={cycle} /></Show>
    </>
  );
}

function SignUpGate({ plan, cycle }: { plan: Plan; cycle: string }) {
  const back = encodeURIComponent(`/onboarding?plan=${plan}&cycle=${cycle}`);
  return (
    <div className="mx-auto grid min-h-dvh max-w-md content-center gap-6 px-5 text-center">
      <BrandLogo className="mx-auto" />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Create your account to set up M.E.</h1>
        <p className="mt-2 text-sm text-muted-foreground">It takes about three minutes. You won&apos;t be charged until your 7-day trial ends.</p>
      </div>
      <div className="flex flex-col gap-2">
        <Link href={`/sign-up?redirect_url=${back}`} className={buttonClass({ size: "lg" })}>Create free account</Link>
        <Link href={`/sign-in?redirect_url=${back}`} className={buttonClass({ variant: "ghost" })}>I already have an account</Link>
      </div>
    </div>
  );
}

function WizardBody({ plan, cycle }: { plan: Plan; cycle: "monthly" | "annual" }) {
  const router = useRouter();
  const { data, error, loading, reload } = useApi<Cfg>("/api/agent/config");
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Record<string, string | null>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [sim, setSim] = useState(false);
  const [claimed, setClaimed] = useState<string | null>(null);

  if (loading) return <div className="grid min-h-dvh place-items-center text-sm text-muted-foreground">Getting things ready…</div>;
  if (error || !data) return <div className="grid min-h-dvh place-items-center px-5 text-center text-sm text-red-300" role="alert">{error ?? "Couldn't load your setup."}</div>;

  const v = (k: string): string => (k in d ? d[k] : k === "businessName" ? data.businessName : (data.config as Record<string, string | null | undefined>)[k]) ?? "";
  const set = (k: string, val: string | null) => setD((p) => ({ ...p, [k]: val }));
  const nameMissing = !v("businessName").trim();

  /** Saves what changed on this step. Returns false (and shows why) if it failed. */
  async function save(): Promise<boolean> {
    if (!Object.keys(d).length) return true;
    setBusy(true); setMsg(null);
    try {
      const body = { ...d, ...("transferPhone" in d ? { transferPhone: d.transferPhone?.trim() || null } : {}) };
      await sendJson("/api/agent/config", "PATCH", body);
      setD({}); await reload();
      return true;
    } catch (e) { setMsg(e instanceof Error ? e.message : "Couldn't save."); return false; }
    finally { setBusy(false); }
  }
  const next = async () => { if (await save()) setStep((s) => Math.min(s + 1, 2)); };

  async function startTrial() {
    if (!(await save())) return;
    setBusy(true); setMsg(null);
    try {
      const r = await sendJson<{ url: string }>("/api/stripe/checkout", "POST", { plan, billingCycle: cycle });
      window.location.assign(r.url);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Couldn't start checkout."); setBusy(false); }
  }

  return (
    <div className="mx-auto min-h-dvh max-w-2xl px-5 py-8">
      <header className="flex items-center justify-between"><BrandLogo /><Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">Skip for now</Link></header>
      <ol aria-label="Setup progress" className="mt-8 flex gap-2">
        {STEPS.map((s, i) => (
          <li key={s} className="flex-1" aria-current={i === step ? "step" : undefined}>
            <div className={cn("h-1 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-zinc-800")} />
            <span className={cn("mt-2 hidden text-xs sm:block", i === step ? "text-foreground" : "text-muted-foreground")}>{i < step && <Check className="mr-1 inline size-3" aria-hidden />}Step {i + 1}</span>
          </li>
        ))}
      </ol>
      <h1 className="mt-6 text-2xl font-semibold tracking-tight">Step {step + 1}: {STEPS[step]}</h1>

      <div className="mt-6 space-y-6">
        {step === 0 && (<>
          <label className="block"><span className="text-sm font-medium">Business name</span>
            <input className={field} value={v("businessName")} onChange={(e) => set("businessName", e.target.value)} maxLength={120} placeholder="Summit Family Dental" /></label>
          <div><p className="text-sm text-muted-foreground">Paste your website and M.E. reads it for your services, hours and prices. You review everything before it&apos;s saved.</p>
            <div className="mt-3"><KnowledgeManager /></div></div>
        </>)}
        {step === 1 && (<>
          <VoicePicker value={v("voiceId")} sample={v("greeting")} onChange={(x) => setD((p) => ({ ...p, voiceId: x.id, voiceName: x.name }))} />
          <label className="block"><span className="text-sm font-medium">How M.E. answers</span>
            <textarea className={cn(field, "min-h-20")} value={v("greeting")} onChange={(e) => set("greeting", e.target.value)} maxLength={500} /></label>
          <Button variant="secondary" onClick={async () => { if (await save()) setSim(true); }} disabled={busy}><Headphones /> Test M.E.</Button>
        </>)}
        {step === 2 && (<>
          <label className="block"><span className="text-sm font-medium">Phone number to transfer to</span>
            <input className={field} value={v("transferPhone")} onChange={(e) => set("transferPhone", e.target.value)} placeholder="+13035550142" inputMode="tel" />
            <span className="mt-1 block text-xs text-muted-foreground">Include the country code, like +1. Leave blank and M.E. takes a message instead.</span></label>
          <label className="block"><span className="text-sm font-medium">When M.E. should transfer</span>
            <textarea className={cn(field, "min-h-24")} value={v("transferRules")} onChange={(e) => set("transferRules", e.target.value)} maxLength={2000} placeholder="Emergencies, existing patients with billing questions, anyone who asks for a person." /></label>
          <PhoneClaim number={claimed ?? data.config.assignedPhoneNumber ?? null} onClaimed={setClaimed} />
        </>)}
      </div>

      {msg && <p role="alert" className="mt-4 text-sm text-red-300">{msg}</p>}
      <div className="mt-8 flex items-center justify-between">
        <Button variant="ghost" onClick={() => setStep((s) => Math.max(s - 1, 0))} disabled={step === 0 || busy}><ArrowLeft /> Back</Button>
        {step < 2
          ? <Button onClick={next} disabled={busy || nameMissing}>{busy ? "Saving…" : "Continue"} <ArrowRight /></Button>
          : <div className="flex gap-2">
              <Button variant="secondary" onClick={async () => { if (await save()) router.push("/dashboard"); }} disabled={busy}>Finish without a plan</Button>
              <Button onClick={startTrial} disabled={busy}>{busy ? "One moment…" : `Start 7-day trial · ${PLAN_NAME[plan]}`}</Button>
            </div>}
      </div>
      <CallSimulator open={sim} onClose={() => setSim(false)} greeting={v("greeting")} businessName={v("businessName")} />
    </div>
  );
}
