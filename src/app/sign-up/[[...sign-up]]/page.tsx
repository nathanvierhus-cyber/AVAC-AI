import { Suspense } from "react";
import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { BrandLogo } from "@/components/BrandLogo";
import { authEnabled } from "@/lib/auth-config";

export const metadata = { title: "Create your account" };

export default function Page() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-5 py-12">
      <BrandLogo />
      {authEnabled ? <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}><SignUp /></Suspense> : <p className="max-w-sm text-center text-sm text-muted-foreground">Sign-up isn&apos;t configured on this server. <Link href="/" className="text-indigo-400 underline">Back home</Link></p>}
    </main>
  );
}
