"use client";

import Link from "next/link";
import { Show, UserButton } from "@clerk/nextjs";
import { buttonClass } from "@/components/ui/button";

const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

/** Sign-in controls. Shows the account menu when signed in, Log in and Get started when not. */
export function NavAuth() {
  const out = (
    <>
      <Link href="/sign-in" className={buttonClass({ variant: "ghost", size: "sm" })}>Log in</Link>
      <Link href="/onboarding" className={buttonClass({ size: "sm" })}>Get started</Link>
    </>
  );
  if (!hasClerk) return out;
  return (
    <>
      <Show when="signed-out">{out}</Show>
      <Show when="signed-in">
        <Link href="/dashboard" className={buttonClass({ variant: "secondary", size: "sm" })}>Dashboard</Link>
        <UserButton />
      </Show>
    </>
  );
}
