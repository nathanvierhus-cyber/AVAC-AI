import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ingestCompletedCall } from "@/lib/call-ingest";
import { getDb } from "@/lib/db";

const schema = z.object({
  workspaceSlug: z.string().min(1),
  externalCallId: z.string().min(1).max(120),
  callerNumber: z.string().min(3).max(32),
  callerName: z.string().max(120).nullish(),
  startedAt: z.coerce.date(),
  durationSeconds: z.number().int().min(0).max(14_400),
  outcome: z.enum(["BOOKED", "TRANSFERRED", "FOLLOW_UP", "HUNG_UP"]),
  sentiment: z.enum(["POSITIVE", "NEUTRAL", "NEGATIVE"]).optional(),
  reason: z.string().max(300).nullish(),
  summary: z.string().max(4000).nullish(),
  recordingUrl: z.string().url().nullish(),
  transcript: z.array(z.object({ role: z.enum(["ai", "caller"]), text: z.string(), at: z.number() })).default([]),
  appointment: z.object({ service: z.string(), scheduledFor: z.coerce.date(), valueCents: z.number().int().min(0).optional() }).nullish(),
});

/** Generic "a call finished" hook for any telephony source. Vapi has its own route (`/api/webhooks/vapi`). */
export async function POST(req: NextRequest) {
  const expected = process.env.CALL_WEBHOOK_SECRET;
  const got = req.headers.get("x-webhook-secret") ?? "";
  const ok = expected && Buffer.byteLength(got) === Buffer.byteLength(expected) && timingSafeEqual(Buffer.from(got), Buffer.from(expected));
  if (!ok) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid call." }, { status: 400 });
  const { workspaceSlug, ...call } = parsed.data;
  const ws = await getDb().workspace.findUnique({ where: { slug: workspaceSlug }, select: { id: true } });
  if (!ws) return NextResponse.json({ error: "Unknown workspace." }, { status: 404 });
  const result = await ingestCompletedCall(ws.id, call);
  return NextResponse.json({ ok: true, duplicate: result.duplicate, callLogId: result.callLogId });
}
