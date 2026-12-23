import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export function FinalCta() {
  return (
    <section className="px-5 pb-24">
      <div className="mx-auto max-w-4xl rounded-3xl border border-indigo-500/30 bg-gradient-to-br from-indigo-500/15 via-zinc-950 to-emerald-500/10 px-6 py-16 text-center">
        <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">Ready to stop missing calls? Leave it to M.E.</h2>
        <p className="mx-auto mt-4 max-w-md text-muted-foreground">Set up in minutes. Free for 7 days.</p>
        <Link href="/onboarding" className={buttonClass({ size: "lg" }, "mt-8")}>Test M.E. Now</Link>
      </div>
    </section>
  );
}
