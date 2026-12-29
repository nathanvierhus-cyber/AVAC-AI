import type { PlanTier } from "@/generated/prisma/client";

export type PaidPlan = "starter" | "growth" | "agency";
export type BillingCycle = "monthly" | "annual";

export const MINUTES_BY_TIER: Record<PlanTier, number> = {
  FREE_TRIAL: 30,
  STARTER: 150,
  GROWTH: 600,
  AGENCY: 99999,
};

export const PLAN_TO_TIER: Record<PaidPlan, PlanTier> = {
  starter: "STARTER",
  growth: "GROWTH",
  agency: "AGENCY",
};

/** The tier a workspace actually gets for a Stripe subscription status. Its minutes are MINUTES_BY_TIER of the result. */
export function effectiveTierFor(stripeStatus: string, paidTier: PlanTier): PlanTier {
  switch (stripeStatus) {
    case "active":
    case "trialing":
      return paidTier;
    // Stripe is still retrying the payment, so access stays until it gives up.
    case "past_due":
      return paidTier;
    default:
      return "FREE_TRIAL";
  }
}

export const TIER_LABEL: Record<PlanTier, string> = {
  FREE_TRIAL: "Free trial",
  STARTER: "Starter",
  GROWTH: "Growth",
  AGENCY: "Agency",
};

const PRICE_ENV: Record<PaidPlan, Record<BillingCycle, string>> = {
  starter: { monthly: "STRIPE_PRICE_STARTER_MONTHLY", annual: "STRIPE_PRICE_STARTER_ANNUAL" },
  growth: { monthly: "STRIPE_PRICE_GROWTH_MONTHLY", annual: "STRIPE_PRICE_GROWTH_ANNUAL" },
  agency: { monthly: "STRIPE_PRICE_AGENCY_MONTHLY", annual: "STRIPE_PRICE_AGENCY_ANNUAL" },
};

export function priceIdFor(plan: PaidPlan, cycle: BillingCycle): string | undefined {
  return process.env[PRICE_ENV[plan][cycle]] || undefined;
}

/** Which plan a Stripe price belongs to, from the configured price ids. */
export function tierForPriceId(priceId: string | undefined): PlanTier | null {
  if (!priceId) return null;
  for (const plan of Object.keys(PRICE_ENV) as PaidPlan[]) {
    for (const cycle of ["monthly", "annual"] as const) {
      if (process.env[PRICE_ENV[plan][cycle]] === priceId) return PLAN_TO_TIER[plan];
    }
  }
  return null;
}

/** Public base URL for redirects and webhook callbacks. */
export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
}
