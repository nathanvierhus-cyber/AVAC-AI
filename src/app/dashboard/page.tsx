import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { getOrCreateWorkspace } from "@/lib/auth";

export const metadata = { title: "Dashboard" };

async function Content({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const ws = await getOrCreateWorkspace(); // also creates the workspace on first visit
  if (!ws) redirect("/sign-in");
  const sp = await searchParams;
  return <DashboardShell justSubscribed={sp.success === "true"} />;
}

export default function Page(props: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<div className="grid min-h-dvh place-items-center text-sm text-muted-foreground">Loading your dashboard…</div>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}
