import { Suspense } from "react";
import { Wizard } from "@/components/onboarding/Wizard";

export const metadata = { title: "Set up M.E." };

async function Content({ searchParams }: { searchParams: PageProps<"/onboarding">["searchParams"] }) {
  const sp = await searchParams;
  const plan = sp.plan === "starter" || sp.plan === "agency" ? sp.plan : "growth";
  const cycle = sp.cycle === "annual" ? "annual" : "monthly";
  return <Wizard plan={plan} cycle={cycle} />;
}

export default function Page(props: PageProps<"/onboarding">) {
  return (
    <Suspense fallback={<div className="grid min-h-dvh place-items-center text-sm text-muted-foreground">Getting things ready…</div>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}
