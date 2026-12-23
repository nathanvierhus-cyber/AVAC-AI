import "server-only";
import { getDb } from "@/lib/db";
import { isAfterHours, type RoiTotals } from "@/lib/roi";

type Hours = Record<string, { open: string; close: string } | null>;

/** Last-30-day numbers for one workspace. Always called with a workspace the caller owns. */
export async function getAnalytics(workspaceId: string, timezone: string, hours: Hours, now = new Date()) {
  const db = getDb();
  const since = new Date(now.getTime() - 30 * 86_400_000);
  const calls = await db.callLog.findMany({
    where: { workspaceId, startedAt: { gte: since } },
    select: { startedAt: true, durationSeconds: true, outcome: true, appointment: { select: { estimatedValueCents: true, status: true } } },
    orderBy: { startedAt: "asc" },
  });

  const count = { BOOKED: 0, TRANSFERRED: 0, FOLLOW_UP: 0, HUNG_UP: 0 };
  const roi: RoiTotals = { totalCallSeconds: 0, bookings: 0, afterHoursBookings: 0, afterHoursBookingValueCents: 0 };
  let pipelineCents = 0;
  const perDay = new Map<string, { calls: number; booked: number }>();

  for (const c of calls) {
    count[c.outcome]++;
    roi.totalCallSeconds += c.durationSeconds;
    const day = c.startedAt.toISOString().slice(0, 10);
    const d = perDay.get(day) ?? { calls: 0, booked: 0 };
    d.calls++;
    if (c.outcome === "BOOKED") {
      d.booked++;
      roi.bookings++;
      const value = c.appointment && c.appointment.status !== "CANCELED" ? c.appointment.estimatedValueCents : 0;
      pipelineCents += value;
      if (isAfterHours(c.startedAt, hours, timezone)) {
        roi.afterHoursBookings++;
        roi.afterHoursBookingValueCents += value;
      }
    }
    perDay.set(day, d);
  }

  return {
    periodDays: 30,
    totalCalls: calls.length,
    booked: count.BOOKED,
    handedOff: count.TRANSFERRED,
    followUps: count.FOLLOW_UP,
    hungUp: count.HUNG_UP,
    pipelineCents,
    roi,
    perDay: [...perDay.entries()].map(([date, v]) => ({ date, ...v })),
  };
}
