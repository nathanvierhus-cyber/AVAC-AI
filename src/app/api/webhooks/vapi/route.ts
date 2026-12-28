import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ingestCompletedCall, type Turn } from "@/lib/call-ingest";
import { getDb } from "@/lib/db";
import type { CallOutcome } from "@/generated/prisma/client";

const reportSchema = z.object({
  message: z.object({
    type: z.string(),
    endedReason: z.string().optional(),
    durationSeconds: z.number().optional(),
    summary: z.string().optional(),
    call: z.object({
      id: z.string(),
      startedAt: z.string().optional(),
      endedAt: z.string().optional(),
      assistantId: z.string().optional(),
      customer: z.object({ number: z.string().optional() }).optional(),
    }).passthrough(),
    assistant: z.object({ id: z.string().optional() }).passthrough().optional(),
    artifact: z.object({
      recordingUrl: z.string().optional(),
      messages: z.array(z.object({ role: z.string(), message: z.string().optional(), secondsFromStart: z.number().optional() }).passthrough()).optional(),
    }).passthrough().optional(),
    analysis: z.object({ structuredData: z.record(z.string(), z.unknown()).optional() }).passthrough().optional(),
  }).passthrough(),
});

function secretOk(req: NextRequest): boolean {
  const expected = process.env.VAPI_WEBHOOK_SECRET;
  if (!expected) return false;
  const got = req.headers.get("x-vapi-secret") ?? "";
  const a = Buffer.from(got), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function outcomeFrom(structured: Record<string, unknown> | undefined, endedReason: string | undefined, seconds: number): CallOutcome {
  const o = typeof structured?.outcome === "string" ? structured.outcome.toLowerCase().replace(/[\s-]+/g, "_") : "";
  if (o === "booked") return "BOOKED";
  if (o === "transferred" || o === "transferred_to_operator") return "TRANSFERRED";
  if (o === "follow_up" || o === "follow_up_needed") return "FOLLOW_UP";
  if (endedReason?.includes("forwarded") || endedReason?.includes("transfer")) return "TRANSFERRED";
  return seconds < 10 ? "HUNG_UP" : "FOLLOW_UP";
}

/** Vapi's end-of-call report: saves the call, books the minutes, and queues the follow-up text. */
export async function POST(req: NextRequest) {
  if (!secretOk(req)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const body = await req.json().catch(() => null);
  const type = (body as { message?: { type?: string } } | null)?.message?.type;
  if (type !== "end-of-call-report") return NextResponse.json({ ignored: true }); // other server messages aren't needed
  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Unrecognized report." }, { status: 400 });
  const m = parsed.data.message;

  const assistantId = m.call.assistantId ?? m.assistant?.id;
  const cfg = assistantId ? await getDb().agentConfig.findFirst({ where: { vapiAssistantId: assistantId }, select: { workspaceId: true } }) : null;
  if (!cfg) return NextResponse.json({ ignored: "unknown assistant" }); // 200 so Vapi doesn't keep retrying

  const startedAt = m.call.startedAt ? new Date(m.call.startedAt) : new Date();
  const endedAt = m.call.endedAt ? new Date(m.call.endedAt) : null;
  const seconds = Math.max(0, Math.round(m.durationSeconds ?? (endedAt ? (endedAt.getTime() - startedAt.getTime()) / 1000 : 0)));
  const sd = m.analysis?.structuredData;
  const outcome = outcomeFrom(sd, m.endedReason, seconds);

  const transcript: Turn[] = (m.artifact?.messages ?? [])
    .filter((t) => (t.role === "user" || t.role === "assistant" || t.role === "bot") && t.message)
    .map((t) => ({ role: t.role === "user" ? "caller" : "ai", text: t.message!, at: Math.round(t.secondsFromStart ?? 0) }));

  const when = typeof sd?.appointmentTime === "string" ? new Date(sd.appointmentTime) : null;
  const appointment = outcome === "BOOKED" && when && !Number.isNaN(when.getTime())
    ? { service: typeof sd?.service === "string" ? sd.service : "Appointment", scheduledFor: when }
    : null;

  const result = await ingestCompletedCall(cfg.workspaceId, {
    externalCallId: m.call.id,
    callerNumber: m.call.customer?.number ?? "Unknown",
    callerName: typeof sd?.callerName === "string" ? sd.callerName : null,
    startedAt, endedAt, durationSeconds: seconds, outcome,
    reason: typeof sd?.reason === "string" ? sd.reason : null,
    summary: m.summary ?? null,
    transcript,
    recordingUrl: m.artifact?.recordingUrl ?? null,
    appointment,
  });
  return NextResponse.json({ ok: true, duplicate: result.duplicate });
}
