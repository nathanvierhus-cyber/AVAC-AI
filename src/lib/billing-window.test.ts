import assert from "node:assert/strict";
import { test } from "node:test";
import { anchorDayFor, isLaterWindow, monthlyWindowStart } from "./billing-window";

const utc = (s: string) => new Date(`${s}Z`);

test("same month returns the period start", () => {
  const start = utc("2027-01-15T10:30:00");
  assert.deepEqual(monthlyWindowStart(start, utc("2027-01-20T00:00:00")), start);
});

test("moves forward one month once the renewal moment passes", () => {
  const start = utc("2027-01-15T10:30:00");
  assert.deepEqual(monthlyWindowStart(start, utc("2027-02-15T10:29:59")), start);
  assert.deepEqual(monthlyWindowStart(start, utc("2027-02-15T10:30:00")), utc("2027-02-15T10:30:00"));
});

test("an annual plan still gets a new window every month", () => {
  const start = utc("2027-01-15T10:30:00");
  assert.deepEqual(monthlyWindowStart(start, utc("2027-07-20T00:00:00")), utc("2027-07-15T10:30:00"));
  assert.deepEqual(monthlyWindowStart(start, utc("2028-01-14T00:00:00")), utc("2027-12-15T10:30:00"));
});

test("crosses a year boundary", () => {
  const start = utc("2027-11-20T08:00:00");
  assert.deepEqual(monthlyWindowStart(start, utc("2028-02-21T00:00:00")), utc("2028-02-20T08:00:00"));
});

test("the 31st clamps to the last day of shorter months", () => {
  const start = utc("2027-01-31T12:00:00");
  assert.deepEqual(monthlyWindowStart(start, utc("2027-02-28T12:00:00")), utc("2027-02-28T12:00:00"));
  assert.deepEqual(monthlyWindowStart(start, utc("2027-04-30T12:00:00")), utc("2027-04-30T12:00:00"));
  assert.deepEqual(monthlyWindowStart(start, utc("2028-02-29T12:00:00")), utc("2028-02-29T12:00:00")); // leap year
});

test("a stored anchor day returns to the 31st after a clamped February", () => {
  const feb = utc("2027-02-28T12:00:00"); // stored window, clamped from the 31st
  assert.deepEqual(monthlyWindowStart(feb, utc("2027-03-30T00:00:00"), 31), feb);
  assert.deepEqual(monthlyWindowStart(feb, utc("2027-03-31T12:00:00"), 31), utc("2027-03-31T12:00:00"));
});

test("without a stored anchor day, a clamped window stays on its own day", () => {
  const feb = utc("2027-02-28T12:00:00");
  assert.deepEqual(monthlyWindowStart(feb, utc("2027-03-29T00:00:00")), utc("2027-03-28T12:00:00"));
});

test("an out-of-range or missing anchor day falls back to the period start's day", () => {
  const start = utc("2027-01-15T10:30:00");
  for (const bad of [0, 32, -1, null, undefined]) {
    assert.deepEqual(monthlyWindowStart(start, utc("2027-03-16T00:00:00"), bad), utc("2027-03-15T10:30:00"));
  }
});

test("never returns a window before the period start", () => {
  const start = utc("2027-05-10T00:00:00");
  assert.deepEqual(monthlyWindowStart(start, utc("2027-03-01T00:00:00")), start);
});

test("windows carry no milliseconds, so a stored date can be rewritten safely", () => {
  const start = new Date(Date.UTC(2027, 0, 15, 10, 30, 0, 31));
  assert.equal(monthlyWindowStart(start, utc("2027-02-16T00:00:00")).getUTCMilliseconds(), 0);
});

test("anchorDayFor uses the billing anchor when the period start is that day, clamped or not", () => {
  assert.equal(anchorDayFor(utc("2027-02-28T12:00:00"), utc("2027-01-31T12:00:00")), 31);
  assert.equal(anchorDayFor(utc("2027-03-31T12:00:00"), utc("2027-01-31T12:00:00")), 31);
  assert.equal(anchorDayFor(utc("2027-03-15T12:00:00"), utc("2027-03-15T12:00:00")), 15);
});

test("anchorDayFor falls back to the period start's day when the anchor does not match or is missing", () => {
  assert.equal(anchorDayFor(utc("2027-02-10T12:00:00"), utc("2027-01-31T12:00:00")), 10);
  assert.equal(anchorDayFor(utc("2027-02-10T12:00:00"), null), 10);
  assert.equal(anchorDayFor(utc("2027-02-10T12:00:00")), 10);
});

test("isLaterWindow compares whole seconds and treats no stored window as earlier", () => {
  const a = utc("2027-02-15T10:30:00");
  assert.equal(isLaterWindow(a, null), true);
  assert.equal(isLaterWindow(a, a), false);
  assert.equal(isLaterWindow(new Date(a.getTime() + 500), a), false);
  assert.equal(isLaterWindow(new Date(a.getTime() + 1000), a), true);
  assert.equal(isLaterWindow(a, new Date(a.getTime() + 1000)), false);
});
