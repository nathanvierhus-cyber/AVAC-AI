/**
 * Plan minutes reset monthly, including on annual plans where Stripe's period only moves once a year.
 *
 * Workspace.currentPeriodStart holds the start of the current monthly window. Its milliseconds carry
 * the anchor day (1-31; Stripe times are whole seconds), so that a window clamped to Feb 28 still
 * returns to the 31st in March. Compare windows with isLaterWindow, which ignores milliseconds.
 */
const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
const seconds = (d: Date) => Math.floor(d.getTime() / 1000);

/** The day of month to anchor on: the billing anchor's day if periodStart is that day (possibly clamped). */
export function anchorDayFor(periodStart: Date, billingAnchor?: Date | null): number {
  const day = periodStart.getUTCDate();
  if (!billingAnchor) return day;
  const anchor = billingAnchor.getUTCDate();
  return day === Math.min(anchor, daysInMonth(periodStart.getUTCFullYear(), periodStart.getUTCMonth())) ? anchor : day;
}

/** Start of the monthly window containing `now` (UTC), never earlier than the month of periodStart. */
export function monthlyWindowStart(periodStart: Date, now: Date, anchorDay = periodStart.getUTCMilliseconds() || periodStart.getUTCDate()): Date {
  const year = periodStart.getUTCFullYear();
  const month = periodStart.getUTCMonth();
  const at = (offset: number) =>
    new Date(Date.UTC(year, month + offset, Math.min(anchorDay, daysInMonth(year, month + offset)),
      periodStart.getUTCHours(), periodStart.getUTCMinutes(), periodStart.getUTCSeconds(), anchorDay));
  let offset = (now.getUTCFullYear() - year) * 12 + now.getUTCMonth() - month;
  if (offset > 0 && seconds(at(offset)) > seconds(now)) offset -= 1;
  return at(Math.max(0, offset));
}

export function isLaterWindow(window: Date, stored: Date | null): boolean {
  return !stored || seconds(window) > seconds(stored);
}
