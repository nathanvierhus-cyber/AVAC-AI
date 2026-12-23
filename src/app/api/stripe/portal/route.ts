import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/auth";
import { appUrl } from "@/lib/plans";
import { getStripe } from "@/lib/stripe";

/** Opens the Stripe Customer Portal so subscribers can change card, plan or cancel. */
export async function POST() {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const stripe = getStripe();
  if (!stripe) return NextResponse.json({ error: "Billing isn't set up yet." }, { status: 503 });
  if (!ws.stripeCustomerId) return NextResponse.json({ error: "You don't have a subscription yet." }, { status: 404 });
  const session = await stripe.billingPortal.sessions.create({ customer: ws.stripeCustomerId, return_url: `${appUrl()}/dashboard` });
  return NextResponse.json({ url: session.url });
}
