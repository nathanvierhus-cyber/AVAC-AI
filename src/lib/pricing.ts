/** Public plan details, safe to import in the browser. Billing amounts live in Stripe; keep these in step with the Stripe prices. */
export const PLANS = [
  {
    id: "starter", name: "Starter", monthly: 99, tagline: "For a single location getting started.",
    features: ["150 AI minutes a month", "1 phone number", "Appointment booking", "Call recordings and transcripts", "Email support"],
  },
  {
    id: "growth", name: "Growth", monthly: 249, tagline: "For busy teams that can't afford missed calls.", highlight: true,
    features: ["600 AI minutes a month", "Follow-up texts after every call", "Transfer to a live person", "Website and document training", "ROI dashboard", "Priority support"],
  },
  {
    id: "agency", name: "Agency", monthly: 499, tagline: "For multi-location and agencies.",
    features: ["Unlimited AI minutes", "Everything in Growth", "Multiple locations", "Onboarding call with our team", "Dedicated support"],
  },
] as const;

export type PlanId = (typeof PLANS)[number]["id"];
export const ANNUAL_DISCOUNT = 0.2;
export const annualMonthly = (monthly: number) => Math.round(monthly * (1 - ANNUAL_DISCOUNT));
export const isPlanId = (v: unknown): v is PlanId => PLANS.some((p) => p.id === v);
