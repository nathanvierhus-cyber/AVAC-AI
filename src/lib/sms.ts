export const SMS_TRIGGERS = ["APPOINTMENT_BOOKED", "TRANSFERRED_TO_OPERATOR", "CALLER_HUNG_UP_EARLY"] as const;
export type SmsTriggerKey = (typeof SMS_TRIGGERS)[number];

export const TRIGGER_META: Record<SmsTriggerKey, { label: string; when: string; defaultBody: string }> = {
  APPOINTMENT_BOOKED: {
    label: "Appointment booked",
    when: "Sent after the AI books an appointment.",
    defaultBody: "Hi {{name}}, you're booked with {{business}}! Add it to your calendar: {{calendar_link}}",
  },
  TRANSFERRED_TO_OPERATOR: {
    label: "Transferred to operator",
    when: "Sent when the AI hands the call to a person.",
    defaultBody: "Hi {{name}}, this is {{business}}. We've passed your call to a team member, who will be with you shortly.",
  },
  CALLER_HUNG_UP_EARLY: {
    label: "Caller hung up early",
    when: "Sent when the caller hangs up before the AI can help.",
    defaultBody: "Sorry we missed you at {{business}}, how can we help? Reply here and we'll get right back to you.",
  },
};

export const SMS_PLACEHOLDERS = ["{{name}}", "{{business}}", "{{calendar_link}}"] as const;

/** Fills {{name}}, {{business}} and {{calendar_link}}. Unknown placeholders are left out, not shown raw. */
export function renderSms(body: string, vars: { name?: string | null; business: string; calendarLink?: string | null }): string {
  const map: Record<string, string> = {
    name: vars.name?.trim().split(/\s+/)[0] || "there",
    business: vars.business,
    calendar_link: vars.calendarLink || "",
  };
  return body
    .replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => map[key] ?? "")
    .replace(/[ \t]+/g, " ")
    .replace(/\s+([,.!?])/g, "$1")
    .trim();
}
