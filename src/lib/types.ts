import type { RoiTotals } from "@/lib/roi";

/** Shape of GET /api/analytics. */
export type AnalyticsData = {
  periodDays: number;
  totalCalls: number;
  booked: number;
  handedOff: number;
  followUps: number;
  hungUp: number;
  pipelineCents: number;
  roi: RoiTotals;
  perDay: { date: string; calls: number; booked: number }[];
  assumptions: { hourlyRateCents: number; customerLtvCents: number; adminMinutesPerBooking: number };
  plan: { tier: "FREE_TRIAL" | "STARTER" | "GROWTH" | "AGENCY"; status: string; minutesIncluded: number; minutesUsed: number; hasSubscription: boolean };
  agent: { status: "DRAFT" | "LIVE" | "PAUSED"; phoneNumber: string | null; businessName: string; greeting: string };
};
