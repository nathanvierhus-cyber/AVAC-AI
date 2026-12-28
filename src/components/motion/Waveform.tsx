"use client";

import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export type WaveState = "idle" | "listening" | "speaking";

const COLOR: Record<WaveState, string> = { idle: "#52525b", listening: "#6366f1", speaking: "#10b981" };

/**
 * A row of bars that move with `level` (0 to 1, the live volume) while active.
 * Indigo means the caller is talking, emerald means M.E. is.
 */
export function Waveform({ state, level = 0, bars = 32, className }: { state: WaveState; level?: number; bars?: number; className?: string }) {
  const reduce = useReducedMotion();
  const active = state !== "idle";
  return (
    <div className={cn("flex h-16 items-center justify-center gap-[3px]", className)} role="img" aria-label={state === "idle" ? "Waiting" : state === "listening" ? "Listening to you" : "M.E. is speaking"}>
      {Array.from({ length: bars }, (_, i) => {
        const shape = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.9 + 1)) * (1 - Math.abs(i - bars / 2) / (bars / 1.6));
        const h = active ? 6 + shape * 52 * (state === "listening" ? Math.max(0.15, level) : 0.55 + level * 0.45) : 4 + shape * 6;
        return (
          <motion.span
            key={i}
            className="w-[3px] rounded-full"
            animate={{ height: h, backgroundColor: COLOR[state] }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 18, delay: active ? (i % 5) * 0.012 : 0 }}
          />
        );
      })}
    </div>
  );
}
