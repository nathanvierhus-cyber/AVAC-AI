"use client";

import { useState } from "react";
import { UserButton } from "@clerk/nextjs";
import { BookOpen, LayoutDashboard, MessageSquareText, Phone, Settings2 } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { KnowledgeManager } from "@/components/onboarding/KnowledgeManager";
import { cn } from "@/lib/utils";
import { AgentSettings } from "./AgentSettings";
import { CallsTab } from "./CallsTab";
import { Overview } from "./Overview";
import { SmsRules } from "./SmsRules";

const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
const TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "calls", label: "Calls", icon: Phone },
  { id: "agent", label: "M.E. settings", icon: Settings2 },
  { id: "knowledge", label: "What M.E. knows", icon: BookOpen },
  { id: "followups", label: "Follow-ups", icon: MessageSquareText },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function DashboardShell({ justSubscribed }: { justSubscribed: boolean }) {
  const [tab, setTab] = useState<TabId>("overview");
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <aside className="border-b border-border bg-zinc-950/60 p-4 md:sticky md:top-0 md:h-dvh md:border-b-0 md:border-r">
        <div className="flex items-center justify-between md:block"><BrandLogo />{hasClerk && <div className="md:hidden"><UserButton /></div>}</div>
        <nav aria-label="Dashboard" className="mt-4 flex gap-1 overflow-x-auto md:mt-8 md:flex-col">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined}
              className={cn("flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring", tab === id ? "bg-zinc-800 text-foreground" : "text-muted-foreground hover:bg-zinc-900 hover:text-foreground")}>
              <Icon className="size-4" aria-hidden />{label}
            </button>
          ))}
        </nav>
        {hasClerk && <div className="mt-auto hidden pt-8 md:block"><UserButton showName /></div>}
      </aside>
      <main className="min-w-0 p-5 md:p-8">
        {tab === "overview" && <Overview justSubscribed={justSubscribed} />}
        {tab === "calls" && <><h1 className="mb-5 text-2xl font-semibold tracking-tight">Calls</h1><CallsTab /></>}
        {tab === "agent" && <><h1 className="mb-5 text-2xl font-semibold tracking-tight">M.E. settings</h1><AgentSettings /></>}
        {tab === "knowledge" && <><h1 className="mb-5 text-2xl font-semibold tracking-tight">What M.E. knows</h1><KnowledgeManager /></>}
        {tab === "followups" && <><h1 className="mb-5 text-2xl font-semibold tracking-tight">Follow-up texts</h1><SmsRules /></>}
      </main>
    </div>
  );
}
