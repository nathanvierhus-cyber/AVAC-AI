/** Totals that don't depend on the owner's assumptions. Computed on the server from CallLog rows. */
export type RoiTotals = {
  totalCallSeconds: number;
  bookings: number;
  /** Bookings made on calls that came in outside business hours. */
  afterHoursBookings: number;
  /** Sum of estimated first-visit value for after-hours bookings, in cents. */
  afterHoursBookingValueCents: number;
};

export type RoiAssumptions = {
  hourlyRateCents: number;
  customerLtvCents: number;
  adminMinutesPerBooking: number;
};

export const DEFAULT_ASSUMPTIONS: RoiAssumptions = {
  hourlyRateCents: 2200,
  customerLtvCents: 45000,
  adminMinutesPerBooking: 6,
};

/** Pure, so the server and the live popover use the same math. */
export function computeRoi(t: RoiTotals, a: RoiAssumptions) {
  const callHours = t.totalCallSeconds / 3600;
  const adminHours = (t.bookings * a.adminMinutesPerBooking) / 60;
  const hoursSaved = callHours + adminHours;
  return {
    hoursSaved,
    payrollSavedCents: Math.round(hoursSaved * a.hourlyRateCents),
    afterHoursBookings: t.afterHoursBookings,
    /** Each after-hours booking is a customer who would likely have gone elsewhere. */
    afterHoursRevenueCents: t.afterHoursBookings * a.customerLtvCents,
    afterHoursBookingValueCents: t.afterHoursBookingValueCents,
  };
}

type Hours = Record<string, { open: string; close: string } | null | undefined>;
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

/** Whether an instant falls outside the weekly opening hours, evaluated in the business's timezone. */
export function isAfterHours(at: Date, hours: Hours, timeZone: string): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = get("weekday").slice(0, 3).toLowerCase();
  const slot = hours[DAYS.includes(day) ? day : "mon"];
  if (!slot) return true;
  const now = `${get("hour")}:${get("minute")}`;
  return now < slot.open || now >= slot.close;
}
