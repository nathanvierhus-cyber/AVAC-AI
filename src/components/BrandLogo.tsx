"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

const BARS = [0.35, 0.7, 1, 0.55, 0.85, 0.4];

/** The M.E. mark: a small voice waveform, the wordmark, and a live "listening" dot. */
export function BrandLogo({ className, showTagline = true, href = "/" }: { className?: string; showTagline?: boolean; href?: string | null }) {
  const reduce = useReducedMotion();
  const body = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="flex h-8 items-center gap-[2px]" aria-hidden>
        {BARS.map((b, i) => (
          <motion.span
            key={i}
            className="w-[3px] rounded-full bg-gradient-to-t from-indigo-500 to-emerald-400"
            style={{ height: `${b * 100}%` }}
            animate={reduce ? undefined : { scaleY: [1, 0.45 + (i % 3) * 0.2, 1] }}
            transition={{ duration: 1.6 + i * 0.12, repeat: Infinity, ease: "easeInOut", delay: i * 0.1 }}
          />
        ))}
      </span>
      <span className="flex flex-col leading-none">
        <span className="flex items-center gap-1.5">
          <span className="text-[17px] font-semibold tracking-tight text-foreground">M.E.</span>
          <span className="relative flex size-2" title="Online and listening">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400/60 motion-reduce:animate-none" />
            <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
            <span className="sr-only">Online and listening</span>
          </span>
        </span>
        {showTagline && <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Maintaining Efficiency</span>}
      </span>
    </span>
  );
  return href ? <Link href={href} aria-label="Maintaining Efficiency (M.E.) home">{body}</Link> : body;
}
