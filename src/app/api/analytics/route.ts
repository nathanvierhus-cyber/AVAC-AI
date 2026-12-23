import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/auth";
import { getAnalytics } from "@/lib/analytics";

export async function GET() {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const data = await getAnalytics(ws.id, ws.timezone, ws.agentConfig.businessHours as never);
  const c = ws.agentConfig;
  return NextResponse.json({
    ...data,
    assumptions: { hourlyRateCents: c.roiHourlyRateCents, customerLtvCents: c.roiCustomerLtvCents, adminMinutesPerBooking: c.roiAdminMinutesPerBooking },
    plan: {
      tier: ws.planTier, status: ws.subscriptionStatus,
      minutesIncluded: ws.minutesIncluded, minutesUsed: ws.minutesUsed,
      hasSubscription: Boolean(ws.stripeSubscriptionId),
    },
    agent: { status: c.status, phoneNumber: c.assignedPhoneNumber, businessName: ws.name, greeting: c.greeting },
  });
}
