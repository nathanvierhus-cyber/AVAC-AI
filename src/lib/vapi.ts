import "server-only";
import { appUrl } from "@/lib/plans";

const BASE = "https://api.vapi.ai";

export class VapiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

/**
 * The provider created a number (or, when `uncertain`, may have: the request got no answer),
 * and we couldn't finish setting it up. The caller must not buy again without a human check.
 */
export class NumberPurchasedError extends VapiError {
  constructor(readonly providerRef: string, cause: unknown, readonly uncertain = false) {
    super(`Number ${providerRef} ${uncertain ? "may have been" : "was"} purchased but not set up: ${cause instanceof Error ? cause.message : cause}`);
  }
}

export const vapiConfigured = () => Boolean(process.env.VAPI_API_KEY);

async function vapi<T>(method: "POST" | "PATCH" | "GET", path: string, body?: unknown): Promise<T> {
  const key = process.env.VAPI_API_KEY;
  if (!key) throw new VapiError("Phone service isn't configured yet (VAPI_API_KEY is missing).");
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  if (!res.ok) throw new VapiError(`Vapi ${method} ${path} failed (${res.status}): ${text.slice(0, 300)}`, res.status);
  return (text ? JSON.parse(text) : {}) as T;
}

type AssistantInput = {
  businessName: string;
  systemPrompt: string;
  greeting: string;
  voiceId: string;
  transferPhone: string | null;
  transferRules: string;
};

/** Maps our saved agent settings to a Vapi assistant. Field names follow Vapi's public API; verify against a live account. */
function assistantBody(a: AssistantInput) {
  const tools = a.transferPhone
    ? [{
        type: "transferCall",
        destinations: [{ type: "number", number: a.transferPhone, description: a.transferRules }],
      }]
    : [];
  return {
    name: `M.E. - ${a.businessName}`.slice(0, 40),
    firstMessage: a.greeting,
    model: {
      provider: process.env.VAPI_MODEL_PROVIDER || "openai",
      model: process.env.VAPI_MODEL || "gpt-4o",
      messages: [{ role: "system", content: a.systemPrompt }],
      ...(tools.length ? { tools } : {}),
    },
    voice: { provider: "11labs", voiceId: a.voiceId },
    recordingEnabled: true,
    server: { url: `${appUrl()}/api/webhooks/vapi`, ...(process.env.VAPI_WEBHOOK_SECRET ? { secret: process.env.VAPI_WEBHOOK_SECRET } : {}) },
    serverMessages: ["end-of-call-report"],
    analysisPlan: {
      structuredDataPlan: {
        enabled: true,
        schema: {
          type: "object",
          properties: {
            outcome: { type: "string", enum: ["booked", "transferred", "follow_up"], description: "How the call ended." },
            callerName: { type: "string" },
            reason: { type: "string", description: "Why the caller phoned." },
            service: { type: "string", description: "Service booked, if any." },
            appointmentTime: { type: "string", description: "ISO 8601 date-time of the booking, if any." },
          },
          required: ["outcome"],
        },
      },
    },
  };
}

/** Creates the assistant, or updates it when one already exists. Returns its id. */
export async function upsertAssistant(existingId: string | null, input: AssistantInput): Promise<string> {
  const body = assistantBody(input);
  if (existingId) {
    await vapi("PATCH", `/assistant/${existingId}`, body);
    return existingId;
  }
  const created = await vapi<{ id: string }>("POST", "/assistant", body);
  return created.id;
}

/** Gets a phone number and points it at the assistant. Uses a Vapi number unless `twilio` creds are given. */
export async function createPhoneNumber(args: { areaCode: string; assistantId: string; name: string }) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (sid && token && args.areaCode) {
    const number = await buyTwilioNumber(sid, token, args.areaCode);
    const res = await vapi<{ id: string; number?: string }>("POST", "/phone-number", {
      provider: "twilio", number, twilioAccountSid: sid, twilioAuthToken: token, assistantId: args.assistantId, name: args.name,
    }).catch((e) => {
      throw new NumberPurchasedError(number, e);
    });
    return { id: res.id, number };
  }
  const res = await vapi<{ id: string; number?: string }>("POST", "/phone-number", {
    provider: "vapi", numberDesiredAreaCode: Number(args.areaCode), assistantId: args.assistantId, name: args.name,
  }).catch((e) => {
    // A VapiError with a status is a clear refusal. Anything else (timeout, dropped connection)
    // leaves it unknown whether Vapi created the number.
    if (e instanceof VapiError && e.status !== undefined) throw e;
    throw new NumberPurchasedError("unknown", e, true);
  });
  if (!res.number) throw new NumberPurchasedError(res.id, "no number assigned yet");
  return { id: res.id, number: res.number };
}

/** True when numbers are bought from Twilio first. A Twilio purchase that never reached Vapi can't be found through Vapi. */
export const buysThroughTwilio = () => Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);

/**
 * Looks for a number the provider already holds for this assistant, so an abandoned purchase can be
 * adopted and not bought again. Throws if the provider can't be asked, or if the list may be cut off.
 */
export async function findNumberForAssistant(assistantId: string): Promise<{ id: string; number: string } | null> {
  const limit = 1000;
  const all = await vapi<Array<{ id: string; number?: string; assistantId?: string | null }>>("GET", `/phone-number?limit=${limit}`);
  if (!Array.isArray(all)) throw new VapiError("Vapi returned an unexpected phone number list.");
  const mine = all.find((n) => n.assistantId === assistantId && n.number);
  if (mine?.number) return { id: mine.id, number: mine.number };
  if (all.length >= limit) throw new VapiError("Too many phone numbers to be sure none belongs to this assistant.");
  return null;
}

/** Unlinks (null) or relinks the assistant on a number: how we stop or resume answering calls. */
export function setNumberAssistant(phoneNumberId: string, assistantId: string | null) {
  // "pending:" and "reconcile:" are placeholders from number provisioning, not provider ids.
  if (phoneNumberId.includes(":")) return Promise.resolve({});
  return vapi("PATCH", `/phone-number/${phoneNumberId}`, { assistantId });
}

async function buyTwilioNumber(sid: string, token: string, areaCode: string): Promise<string> {
  const auth = `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`;
  const base = `https://api.twilio.com/2010-04-01/Accounts/${sid}`;
  const search = await fetch(`${base}/AvailablePhoneNumbers/US/Local.json?AreaCode=${encodeURIComponent(areaCode)}&VoiceEnabled=true&PageSize=1`, {
    headers: { authorization: auth }, signal: AbortSignal.timeout(20_000),
  });
  if (!search.ok) throw new VapiError(`Twilio number search failed (${search.status}).`, search.status);
  const found = (await search.json()) as { available_phone_numbers?: Array<{ phone_number: string }> };
  const pick = found.available_phone_numbers?.[0]?.phone_number;
  if (!pick) throw new VapiError(`No numbers are available in area code ${areaCode}. Try a nearby one.`);
  const buy = await fetch(`${base}/IncomingPhoneNumbers.json`, {
    method: "POST",
    headers: { authorization: auth, "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ PhoneNumber: pick }),
    signal: AbortSignal.timeout(20_000),
  }).catch((e) => {
    // No answer (timeout, dropped connection): Twilio may still have completed the purchase.
    throw new NumberPurchasedError(pick, e, true);
  });
  if (!buy.ok) throw new VapiError(`Twilio number purchase failed (${buy.status}).`, buy.status);
  return pick;
}
