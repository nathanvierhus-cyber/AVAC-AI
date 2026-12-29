import "server-only";
import type { CompletedCall } from "@/lib/call-ingest";

/**
 * GoHighLevel (GHL) call-end sync. After a call is saved, push the caller into GHL as a
 * contact and attach a note with the summary, outcome and any appointment. GHL then handles
 * follow-up texts, bookings and the CRM.
 *
 * Off unless both GHL_API_TOKEN and GHL_LOCATION_ID are set. It never throws into call
 * ingestion: failures are logged and swallowed.
 *
 * UNVERIFIED: request shapes follow GHL API v2 docs from memory and have not been run against
 * a live account. Run checkGhlConnection() first, then one test call.
 */

const BASE = "https://services.leadconnectorhq.com";
const API_VERSION = "2021-07-28";
const TIMEOUT_MS = 8000;

export function ghlConfigured(): boolean {
  return Boolean(process.env.GHL_API_TOKEN && process.env.GHL_LOCATION_ID);
}

async function ghl(path: string, init: { method?: string; body?: unknown } = {}): Promise<unknown> {
  const res = await fetch(`${BASE}${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${process.env.GHL_API_TOKEN}`,
      Version: API_VERSION,
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`GHL ${init.method ?? "GET"} ${path.split("?")[0]} failed: ${res.status}`);
  return res.json();
}

/** Read-only check: can this token read the configured location? Never changes anything in GHL. */
export async function checkGhlConnection(): Promise<{ ok: boolean; detail: string }> {
  if (!ghlConfigured()) return { ok: false, detail: "GHL_API_TOKEN or GHL_LOCATION_ID is not set." };
  try {
    const data = (await ghl(`/locations/${encodeURIComponent(process.env.GHL_LOCATION_ID!)}`)) as {
      location?: { name?: string };
    };
    return { ok: true, detail: `Connected to location "${data.location?.name ?? "unknown"}".` };
  } catch (e) {
    return { ok: false, detail: e instanceof Error ? e.message : "Unknown error." };
  }
}

function noteBody(call: CompletedCall): string {
  const lines = [
    `AI receptionist call: ${call.outcome}`,
    call.reason ? `Reason: ${call.reason}` : null,
    call.summary ? `Summary: ${call.summary}` : null,
    call.appointment
      ? `Appointment: ${call.appointment.service} on ${call.appointment.scheduledFor.toISOString()}`
      : null,
    `Duration: ${Math.round(call.durationSeconds)}s`,
    call.recordingUrl ? `Recording: ${call.recordingUrl}` : null,
  ];
  return lines.filter(Boolean).join("\n");
}

/** Safe to call from ingestion: resolves to false on any problem instead of throwing. */
export async function syncCallToGhl(call: CompletedCall): Promise<boolean> {
  if (!ghlConfigured()) return false;
  try {
    const contact = (await ghl("/contacts/upsert", {
      method: "POST",
      body: {
        locationId: process.env.GHL_LOCATION_ID,
        phone: call.callerNumber,
        ...(call.callerName ? { name: call.callerName } : {}),
        ...(call.appointment?.customerEmail ? { email: call.appointment.customerEmail } : {}),
        source: "AI receptionist",
      },
    })) as { contact?: { id?: string } };
    const id = contact.contact?.id;
    if (!id) throw new Error("GHL upsert returned no contact id");
    await ghl(`/contacts/${encodeURIComponent(id)}/notes`, { method: "POST", body: { body: noteBody(call) } });
    return true;
  } catch (e) {
    console.error("[ghl] call sync failed:", e instanceof Error ? e.message : e);
    return false;
  }
}
