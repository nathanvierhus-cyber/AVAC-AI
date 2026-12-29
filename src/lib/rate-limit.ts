import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { Workspace } from "@/generated/prisma/client";
import { authEnabled } from "@/lib/auth-config";

/**
 * Guard for routes that spend Anthropic / ElevenLabs credit.
 *
 * The counters live in memory, so they are PER SERVER INSTANCE and reset on
 * restart or cold start. With several instances the real ceiling is
 * limit x instances. Production needs a shared store (Redis, or a DB table).
 */
const LIMITS = {
  simulate: { max: 30, windowMs: 5 * 60_000 },
  preview: { max: 20, windowMs: 5 * 60_000 },
  scrape: { max: 10, windowMs: 10 * 60_000 },
  upload: { max: 10, windowMs: 10 * 60_000 },
} as const;

type AiRoute = keyof typeof LIMITS;

const MAX_KEYS = 10_000;
const windows = new Map<string, { count: number; resetAt: number }>();

/** Counts one request. Returns seconds to wait, or 0 when allowed. */
function hit(key: string, max: number, windowMs: number): number {
  const now = Date.now();
  const current = windows.get(key);
  if (current && current.resetAt > now) {
    if (current.count >= max) return Math.ceil((current.resetAt - now) / 1000);
    current.count += 1;
    return 0;
  }
  if (windows.size >= MAX_KEYS) {
    for (const [k, w] of windows) if (w.resetAt <= now) windows.delete(k);
    // Still full of live windows: drop the oldest so memory stays bounded.
    const oldest = windows.keys().next().value;
    if (windows.size >= MAX_KEYS && oldest !== undefined) windows.delete(oldest);
  }
  windows.delete(key);
  windows.set(key, { count: 1, resetAt: now + windowMs });
  return 0;
}

function tooMany(error: string, retryAfterSeconds: number) {
  return NextResponse.json(
    { error },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}

/** Call right after requireWorkspace(). Returns a 429 to send, or null to go on. */
export function guardAiRoute(
  req: NextRequest,
  ws: Pick<Workspace, "id" | "planTier" | "minutesUsed" | "minutesIncluded">,
  route: AiRoute,
): NextResponse | null {
  // Same rule as enforceMinuteLimit for live calls: Agency never stops.
  if (ws.planTier !== "AGENCY" && ws.minutesUsed >= ws.minutesIncluded) {
    // Only an upgrade or a new billing period clears this, so suggest an hour.
    return tooMany("You've used all the minutes in your plan. Upgrade to keep going.", 3600);
  }

  const { max, windowMs } = LIMITS[route];
  let wait = 0;
  if (!authEnabled) {
    // Demo mode: every visitor shares one workspace, so limit each IP first.
    // The header is client-controlled unless a trusted proxy sets it; the
    // workspace limit below still caps total spend if it is spoofed.
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    wait = hit(`${route}:ip:${ip}`, Math.ceil(max / 2), windowMs);
  }
  if (!wait) wait = hit(`${route}:ws:${ws.id}`, max, windowMs);
  return wait ? tooMany("Too many requests. Please wait a moment and try again.", wait) : null;
}
