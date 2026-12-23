import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";

export function Footer() {
  return (
    <footer className="border-t border-border/60 py-12">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 md:flex-row md:items-start md:justify-between">
        <div className="max-w-xs">
          <BrandLogo />
          <p className="mt-4 text-sm text-muted-foreground">Your 24/7 AI receptionist. It answers, qualifies and books while you run the business.</p>
        </div>
        <nav className="grid grid-cols-2 gap-x-16 gap-y-2 text-sm" aria-label="Footer">
          <Link href="#features" className="text-muted-foreground hover:text-foreground">Features</Link>
          <Link href="#pricing" className="text-muted-foreground hover:text-foreground">Pricing</Link>
          <Link href="#faq" className="text-muted-foreground hover:text-foreground">FAQ</Link>
          <Link href="/onboarding" className="text-muted-foreground hover:text-foreground">Get started</Link>
          <Link href="/sign-in" className="text-muted-foreground hover:text-foreground">Log in</Link>
          <Link href="/dashboard" className="text-muted-foreground hover:text-foreground">Dashboard</Link>
        </nav>
      </div>
      <p className="mx-auto mt-10 max-w-6xl px-5 text-xs text-muted-foreground">© {new Date().getFullYear()} Maintaining Efficiency. All rights reserved.</p>
    </footer>
  );
}
