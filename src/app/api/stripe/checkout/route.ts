import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireWorkspace } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { appUrl, priceIdFor } from "@/lib/plans";
import { getStripe } from "@/lib/stripe";

const bodySchema = z.object({ plan: z.enum(["starter", "growth", "agency"]), billingCycle: z.enum(["monthly", "annual"]) });

/** Starts a Stripe Checkout, with a 7-day free trial for first-time subscribers only. The browser then goes to the returned `url`. */
export async function POST(req: NextRequest) {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a plan and billing cycle." }, { status: 400 });
  const stripe = getStripe();
  if (!stripe) return NextResponse.json({ error: "Billing isn't set up yet." }, { status: 503 });
  const price = priceIdFor(parsed.data.plan, parsed.data.billingCycle);
  if (!price) return NextResponse.json({ error: "That plan isn't available yet." }, { status: 503 });
  if (ws.stripeSubscriptionId && ["TRIALING", "ACTIVE", "PAST_DUE"].includes(ws.subscriptionStatus)) {
    return NextResponse.json({ error: "You already have a subscription. Use Manage billing to change plans." }, { status: 409 });
  }

  let customer = ws.stripeCustomerId;
  if (!customer) {
    const created = await stripe.customers.create({ email: ws.ownerEmail ?? undefined, name: ws.name, metadata: { workspaceId: ws.id } });
    customer = created.id;
    await getDb().workspace.update({ where: { id: ws.id }, data: { stripeCustomerId: customer } });
  }
  // The webhook keeps the last subscription id after a cancellation, so no id means this workspace has never subscribed.
  const trial = ws.stripeSubscriptionId ? {} : { trial_period_days: 7 };
  const meta = { workspaceId: ws.id, plan: parsed.data.plan };
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: ws.id,
    line_items: [{ price, quantity: 1 }],
    subscription_data: { ...trial, metadata: meta },
    metadata: meta,
    success_url: `${appUrl()}/dashboard?success=true`,
    cancel_url: `${appUrl()}/dashboard?canceled=true`,
  });
  return NextResponse.json({ url: session.url });
}
