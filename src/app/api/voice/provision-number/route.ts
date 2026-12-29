import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireWorkspace } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { createPhoneNumber, NumberPurchasedError, vapiConfigured } from "@/lib/vapi";
import { syncAssistantFor } from "@/lib/voice-sync";

const bodySchema = z.object({ areaCode: z.string().regex(/^[2-9]\d{2}$/, "Enter a 3-digit US area code.") });

export async function POST(req: NextRequest) {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  if (!vapiConfigured()) return NextResponse.json({ error: "Phone numbers aren't available yet. The phone service isn't connected." }, { status: 503 });
  if (!process.env.VAPI_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Phone numbers aren't available yet. Call reporting isn't configured (VAPI_WEBHOOK_SECRET is missing)." }, { status: 503 });
  }
  if (ws.subscriptionStatus !== "ACTIVE" && ws.subscriptionStatus !== "TRIALING") {
    return NextResponse.json({ error: "An active plan is required to get a phone number." }, { status: 402 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  if (ws.agentConfig.assignedPhoneNumber) {
    return NextResponse.json({ error: "You already have a number.", number: ws.agentConfig.assignedPhoneNumber }, { status: 409 });
  }

  const sync = await syncAssistantFor(ws.id);
  if (sync.status !== "synced" || !sync.assistantId) {
    return NextResponse.json({ error: sync.message ?? "Couldn't set up your assistant." }, { status: 502 });
  }
  // Claim the slot before buying, so concurrent requests can't buy two numbers.
  const db = getDb();
  const configId = ws.agentConfig.id;
  const claim = `pending:${randomUUID()}`;
  const claimed = await db.agentConfig.updateMany({
    where: { id: configId, vapiPhoneNumberId: null, assignedPhoneNumber: null },
    data: { vapiPhoneNumberId: claim },
  });
  if (claimed.count === 0) {
    return NextResponse.json({ error: "You already have a number, or one is being set up." }, { status: 409 });
  }

  let bought: { id: string; number: string };
  try {
    bought = await createPhoneNumber({ areaCode: parsed.data.areaCode, assistantId: sync.assistantId, name: ws.name.slice(0, 40) });
  } catch (e) {
    if (e instanceof NumberPurchasedError) {
      // Keep the claim so a retry can't buy a second number.
      console.error(`RECONCILE: workspace ${ws.id} has a purchased number ${e.providerRef} that isn't saved:`, e.message);
      return NextResponse.json({ error: "Your number was reserved but setup didn't finish. Contact support." }, { status: 502 });
    }
    console.error("Number provisioning failed:", e instanceof Error ? e.message : e);
    await db.agentConfig.updateMany({ where: { id: configId, vapiPhoneNumberId: claim }, data: { vapiPhoneNumberId: null } });
    return NextResponse.json({ error: "We couldn't get a number in that area code. Try a nearby one." }, { status: 502 });
  }

  const { id, number } = bought;
  try {
    await db.agentConfig.update({
      where: { id: configId },
      data: { vapiPhoneNumberId: id, assignedPhoneNumber: number, status: "LIVE", launchedAt: new Date() },
    });
  } catch (e) {
    console.error(`RECONCILE: workspace ${ws.id} bought provider number id ${id} (${number}) but saving it failed:`, e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Your number was reserved but setup didn't finish. Contact support." }, { status: 502 });
  }
  return NextResponse.json({ number });
}
