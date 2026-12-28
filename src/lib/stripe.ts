import "server-only";
import Stripe from "stripe";

let client: Stripe | null = null;

/** Null when STRIPE_SECRET_KEY isn't set, so routes can answer "billing isn't set up" instead of crashing. */
export function getStripe(): Stripe | null {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY);
  return client;
}
