import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { enforceMinuteLimit } from "@/lib/call-ingest";
import { anchorDayFor, isLaterWindow, monthlyWindowStart } from "@/lib/billing-window";
import { getDb } from "@/lib/db";
import { MINUTES_BY_TIER, PLAN_TO_TIER, effectiveTierFor, tierForPriceId, type PaidPlan } from "@/lib/plans";
import { getStripe } from "@/lib/stripe";
import { setNumberAssistant, vapiConfigured } from "@/lib/vapi";
import type { PlanTier, SubscriptionStatus } from "@/generated/prisma/client";

const STATUS: Record<string, SubscriptionStatus> = {
  trialing: "TRIALING", active: "ACTIVE", past_due: "PAST_DUE", unpaid: "PAST_DUE", canceled: "CANCELED", incomplete_expired: "CANCELED",
};

/** Copies a subscription's state onto its workspace. Running it twice gives the same result. */
async function syncSubscription(sub: Stripe.Subscription, knownWorkspaceId?: string | null) {
  const db = getDb();
  const ws = knownWorkspaceId
    ? await db.workspace.findUnique({ where: { id: knownWorkspaceId } })
    : await db.workspace.findFirst({ where: { OR: [{ stripeSubscriptionId: sub.id }, { stripeCustomerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id }] } });
  if (!ws) return;
  // Stripe does not guarantee event order. A canceled subscription never comes back (re-subscribing
  // creates a new id), so anything later for the same id is stale and would restore the paid tier.
  if (ws.subscriptionStatus === "CANCELED" && ws.stripeSubscriptionId === sub.id) return;

  const item = sub.items.data[0];
  const metaPlan = sub.metadata?.plan as PaidPlan | undefined;
  const tier: PlanTier = tierForPriceId(item?.price.id) ?? (metaPlan && PLAN_TO_TIER[metaPlan]) ?? ws.planTier;
  const effectiveTier = effectiveTierFor(sub.status, tier);

  // Monthly window, not Stripe's period, so annual plans also reset every month. Only paid tiers reset.
  const startSec = item?.current_period_start;
  let window: Date | null = null;
  if (startSec && effectiveTier !== "FREE_TRIAL") {
    const start = new Date(startSec * 1000);
    const anchor = sub.billing_cycle_anchor ? new Date(sub.billing_cycle_anchor * 1000) : null;
    window = monthlyWindowStart(start, new Date(), anchorDayFor(start, anchor));
  }
  const newWindow = window && isLaterWindow(window, ws.currentPeriodStart);
  // Never move the stored window backwards. The same window is rewritten so it records the anchor day.
  const keepWindow = window && !(ws.currentPeriodStart && isLaterWindow(ws.currentPeriodStart, window));

  const updated = await db.workspace.update({
    where: { id: ws.id },
    data: {
      stripeCustomerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
      stripeSubscriptionId: sub.id,
      planTier: effectiveTier,
      subscriptionStatus: STATUS[sub.status] ?? "NONE",
      minutesIncluded: MINUTES_BY_TIER[effectiveTier],
      ...(window && keepWindow ? { currentPeriodStart: window } : {}),
      ...(newWindow ? { minutesUsed: 0 } : {}),
    },
    include: { agentConfig: true },
  });
  await enforceMinuteLimit(ws.id); // a smaller plan may already be used up

  // Plan upgrade or new period: if the line was paused for running out of minutes, turn it back on.
  const cfg = updated.agentConfig;
  if (cfg?.status === "PAUSED" && updated.minutesUsed < updated.minutesIncluded) {
    await db.agentConfig.update({ where: { id: cfg.id }, data: { status: "LIVE" } });
    if (cfg.vapiPhoneNumberId && cfg.vapiAssistantId && vapiConfigured()) {
      await setNumberAssistant(cfg.vapiPhoneNumberId, cfg.vapiAssistantId).catch((e) => console.error("Could not resume phone line:", e));
    }
  }
}

export async function POST(req: NextRequest) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature." }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      if (session.mode === "subscription" && session.subscription) {
        const subId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
        await syncSubscription(await stripe.subscriptions.retrieve(subId), session.client_reference_id);
      }
      break;
    }
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await syncSubscription(event.data.object);
      break;
  }
  return NextResponse.json({ received: true });
}
