import { Suspense } from "react";
import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { BrandLogo } from "@/components/BrandLogo";
import { authEnabled } from "@/lib/auth-config";

export const metadata = { title: "Log in" };

export default function Page() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-5 py-12">
      <BrandLogo />
      {authEnabled ? <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}><SignIn /></Suspense> : <p className="max-w-sm text-center text-sm text-muted-foreground">Sign-in isn&apos;t configured on this server. <Link href="/" className="text-indigo-400 underline">Back home</Link></p>}
    </main>
  );
}
