import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireWorkspace } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { buysThroughTwilio, createPhoneNumber, findNumberForAssistant, NumberPurchasedError, vapiConfigured } from "@/lib/vapi";
import { syncAssistantFor } from "@/lib/voice-sync";

const bodySchema = z.object({ areaCode: z.string().regex(/^[2-9]\d{2}$/, "Enter a 3-digit US area code.") });

const STALE_CLAIM_MS = 10 * 60_000; // far longer than any purchase request can run

function isStaleClaim(value: string): boolean {
  const m = /^pending:(\d+):/.exec(value);
  return m !== null && Date.now() - Number(m[1]) > STALE_CLAIM_MS;
}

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
  // `pending:<time>:<id>` is a purchase in progress. `reconcile:<ref>` means a number was (or may
  // have been) bought and a person has to check the provider before anything else is purchased.
  const db = getDb();
  const configId = ws.agentConfig.id;
  const claim = `pending:${Date.now()}:${randomUUID()}`;
  const current = ws.agentConfig.vapiPhoneNumberId;
  // A request that died mid-purchase leaves its `pending:` claim behind. Once it is clearly dead,
  // a new request takes the slot over, then checks the provider before it is allowed to buy.
  const stale = current && isStaleClaim(current) ? current : null;
  const claimed = await db.agentConfig.updateMany({
    where: { id: configId, vapiPhoneNumberId: stale, assignedPhoneNumber: null },
    data: { vapiPhoneNumberId: claim },
  });
  if (claimed.count === 0) {
    const waiting = current?.startsWith("reconcile:");
    return NextResponse.json(
      { error: waiting ? "Your number was reserved but setup didn't finish. Contact support." : "You already have a number, or one is being set up. Try again in a few minutes." },
      { status: 409 },
    );
  }
  const needsSupport = () => NextResponse.json({ error: "Your number was reserved but setup didn't finish. Contact support." }, { status: 502 });
  const save = (id: string, number: string) =>
    // Matching on our own claim means a request that lost the slot can never overwrite another's number.
    db.agentConfig.updateMany({
      where: { id: configId, vapiPhoneNumberId: claim },
      data: { vapiPhoneNumberId: id, assignedPhoneNumber: number, status: "LIVE", launchedAt: new Date() },
    });

  if (stale) {
    // The abandoned request may already have bought a number. Never buy again until that is ruled out.
    console.error(`RECONCILE: workspace ${ws.id} took over an abandoned number claim (${stale}). Checking the provider before buying.`);
    const block = async (why: string) => {
      console.error(`RECONCILE: workspace ${ws.id} needs a manual check before a number is bought: ${why}`);
      await db.agentConfig
        .updateMany({ where: { id: configId, vapiPhoneNumberId: claim }, data: { vapiPhoneNumberId: `reconcile:abandoned-${stale.split(":")[1]}` } })
        .catch(() => {});
      return needsSupport();
    };
    let existing: { id: string; number: string } | null;
    try {
      existing = await findNumberForAssistant(sync.assistantId);
    } catch (e) {
      return block(`the provider lookup failed (${e instanceof Error ? e.message : e})`);
    }
    if (existing) {
      const adopted = await save(existing.id, existing.number).catch(() => ({ count: 0 }));
      if (adopted.count === 0) return block(`found provider number id ${existing.id} (${existing.number}) but could not save it`);
      console.error(`RECONCILE: workspace ${ws.id} adopted provider number id ${existing.id} (${existing.number}) left by the abandoned request.`);
      return NextResponse.json({ number: existing.number });
    }
    // A Twilio purchase that never reached Vapi is invisible to the lookup above.
    if (buysThroughTwilio()) return block("numbers are bought through Twilio, so check the Twilio account for a number bought around that time");
  }

  let bought: { id: string; number: string };
  try {
    bought = await createPhoneNumber({ areaCode: parsed.data.areaCode, assistantId: sync.assistantId, name: ws.name.slice(0, 40) });
  } catch (e) {
    if (e instanceof NumberPurchasedError) {
      // Keep the slot blocked so a retry can't buy a second number, and record what to look for.
      console.error(`RECONCILE: workspace ${ws.id} ${e.uncertain ? "may have" : "has"} a purchased number ${e.providerRef} that isn't saved:`, e.message);
      await db.agentConfig
        .updateMany({ where: { id: configId, vapiPhoneNumberId: claim }, data: { vapiPhoneNumberId: `reconcile:${e.providerRef}` } })
        .catch(() => {});
      return needsSupport();
    }
    console.error("Number provisioning failed:", e instanceof Error ? e.message : e);
    await db.agentConfig.updateMany({ where: { id: configId, vapiPhoneNumberId: claim }, data: { vapiPhoneNumberId: null } });
    return NextResponse.json({ error: "We couldn't get a number in that area code. Try a nearby one." }, { status: 502 });
  }

  const { id, number } = bought;
  const orphaned = async (why: string) => {
    console.error(`RECONCILE: workspace ${ws.id} bought provider number id ${id} (${number}) but ${why}`);
    await db.agentConfig
      .updateMany({ where: { id: configId, vapiPhoneNumberId: claim }, data: { vapiPhoneNumberId: `reconcile:${id}` } })
      .catch(() => {});
    return needsSupport();
  };
  let saved: { count: number };
  try {
    saved = await save(id, number);
  } catch (e) {
    return orphaned(`saving it failed: ${e instanceof Error ? e.message : e}`);
  }
  if (saved.count === 0) return orphaned("its claim was taken over by another request. This number is not attached to the workspace.");
  return NextResponse.json({ number });
}
