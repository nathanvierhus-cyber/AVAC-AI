import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireWorkspace } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { createPhoneNumber, vapiConfigured } from "@/lib/vapi";
import { syncAssistantFor } from "@/lib/voice-sync";

const bodySchema = z.object({ areaCode: z.string().regex(/^[2-9]\d{2}$/, "Enter a 3-digit US area code.") });

export async function POST(req: NextRequest) {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  if (!vapiConfigured()) return NextResponse.json({ error: "Phone numbers aren't available yet. The phone service isn't connected." }, { status: 503 });
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  if (ws.agentConfig.assignedPhoneNumber) {
    return NextResponse.json({ error: "You already have a number.", number: ws.agentConfig.assignedPhoneNumber }, { status: 409 });
  }

  const sync = await syncAssistantFor(ws.id);
  if (sync.status !== "synced" || !sync.assistantId) {
    return NextResponse.json({ error: sync.message ?? "Couldn't set up your assistant." }, { status: 502 });
  }
  try {
    const { id, number } = await createPhoneNumber({ areaCode: parsed.data.areaCode, assistantId: sync.assistantId, name: ws.name.slice(0, 40) });
    await getDb().agentConfig.update({
      where: { id: ws.agentConfig.id },
      data: { vapiPhoneNumberId: id, assignedPhoneNumber: number, status: "LIVE", launchedAt: new Date() },
    });
    return NextResponse.json({ number });
  } catch (e) {
    console.error("Number provisioning failed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "We couldn't get a number in that area code. Try a nearby one." }, { status: 502 });
  }
}
