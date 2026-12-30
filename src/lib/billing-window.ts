/**
 * Plan minutes reset monthly, including on annual plans where Stripe's period only moves once a year.
 *
 * Workspace.currentPeriodStart holds the start of the current monthly window, and
 * Workspace.billingAnchorDay holds the day of month it renews on (1-31). The anchor day is kept
 * separately so that a window clamped to Feb 28 still returns to the 31st in March.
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

/**
 * Start of the monthly window containing `now` (UTC), never earlier than the month of periodStart.
 * `anchorDay` is the stored renewal day; without one, the day of periodStart is used.
 */
export function monthlyWindowStart(periodStart: Date, now: Date, anchorDay?: number | null): Date {
  const day = anchorDay && anchorDay >= 1 && anchorDay <= 31 ? anchorDay : periodStart.getUTCDate();
  const year = periodStart.getUTCFullYear();
  const month = periodStart.getUTCMonth();
  const at = (offset: number) =>
    new Date(Date.UTC(year, month + offset, Math.min(day, daysInMonth(year, month + offset)),
      periodStart.getUTCHours(), periodStart.getUTCMinutes(), periodStart.getUTCSeconds()));
  let offset = (now.getUTCFullYear() - year) * 12 + now.getUTCMonth() - month;
  if (offset > 0 && seconds(at(offset)) > seconds(now)) offset -= 1;
  return at(Math.max(0, offset));
}

/** True when `window` starts after `stored`. Compares whole seconds, as Stripe times are whole seconds. */
export function isLaterWindow(window: Date, stored: Date | null): boolean {
  return !stored || seconds(window) > seconds(stored);
}
