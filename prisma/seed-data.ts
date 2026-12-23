/**
 * Pure data generator for the demo workspace. No database access here, so it can
 * be inspected and tested on its own. prisma/seed.ts writes the result to Postgres.
 *
 * Everything is fictional: names are invented and phone numbers use the
 * 555-01XX range reserved for fiction.
 */

export type Outcome = "BOOKED" | "TRANSFERRED" | "FOLLOW_UP";
export type SentimentValue = "POSITIVE" | "NEUTRAL" | "NEGATIVE";
export type ApptStatus = "SCHEDULED" | "COMPLETED" | "CANCELED" | "NO_SHOW";

export type TranscriptTurn = { role: "ai" | "caller"; text: string; at: number };

export type SeedCall = {
  id: string;
  externalCallId: string;
  callerName: string | null;
  callerNumber: string;
  startedAt: Date;
  endedAt: Date;
  durationSeconds: number;
  outcome: Outcome;
  sentiment: SentimentValue;
  reason: string;
  summary: string;
  transcript: TranscriptTurn[];
  recordingUrl: string | null;
};

export type SeedAppointment = {
  id: string;
  callLogId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  service: string;
  scheduledFor: Date;
  status: ApptStatus;
  estimatedValueCents: number;
};

export const WORKSPACE = {
  name: "Summit Family Dental",
  slug: "summit-family-dental",
  industry: "Dental practice",
  websiteUrl: "https://summitfamilydental.example",
  timezone: "America/Denver",
};

export const AGENT = {
  status: "LIVE" as const,
  businessHours: {
    mon: { open: "08:00", close: "17:00" },
    tue: { open: "08:00", close: "17:00" },
    wed: { open: "08:00", close: "17:00" },
    thu: { open: "08:00", close: "17:00" },
    fri: { open: "08:00", close: "14:00" },
    sat: null,
    sun: null,
  },
  knowledgeBase: [
    "Summit Family Dental is a general and cosmetic dental practice in Denver, CO with two dentists (Dr. Anita Patel and Dr. Marcus Lee) and four hygienists.",
    "Services: cleanings and exams, digital x-rays, fillings, crowns, root canals, teeth whitening, Invisalign, children's dentistry, emergency visits.",
    "New patients are welcome. A first visit is an exam, x-rays and a cleaning, about 90 minutes.",
    "Insurance: we accept Delta Dental, Cigna, MetLife, Aetna and Guardian. We also offer a membership plan for patients without insurance.",
    "Emergencies: same-day appointments are held each morning for pain, swelling or broken teeth.",
  ].join("\n"),
  systemPrompt:
    "You are Ava, the receptionist for Summit Family Dental. Be warm, brief and clear. Answer questions using only the knowledge base. Your job on every call is to book an appointment, or to capture the caller's name, phone number and reason so staff can call back. Never give medical advice or quote exact prices for treatment.",
  greeting:
    "Thanks for calling Summit Family Dental, this is Ava. How can I help you today?",
  transferRules:
    "Transfer to the front desk when the caller: disputes a bill or asks about a specific balance; asks about test results or a diagnosis; is upset and asks for a person; reports a severe emergency such as trouble breathing or uncontrolled bleeding (also tell them to call 911).",
  transferPhone: "+13035550100",
  voiceId: "21m00Tcm4TlvDq8ikWAM",
  voiceName: "Rachel",
  schedulingEnabled: true,
  smsFollowUpEnabled: true,
  requiredLeadFields: ["NAME", "PHONE", "REASON"] as const,
};

// ---------------------------------------------------------------------------
// Deterministic randomness
// ---------------------------------------------------------------------------

/** Small seeded PRNG (mulberry32): same seed, same data. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;
const int = (r: Rand, min: number, max: number) => Math.floor(r() * (max - min + 1)) + min;
const pick = <T,>(r: Rand, items: readonly T[]): T => items[Math.floor(r() * items.length)];
function weighted<T>(r: Rand, entries: ReadonlyArray<readonly [T, number]>): T {
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let x = r() * total;
  for (const [value, w] of entries) {
    if ((x -= w) < 0) return value;
  }
  return entries[entries.length - 1][0];
}

// ---------------------------------------------------------------------------
// Content
// ---------------------------------------------------------------------------

const FIRST = [
  "Olivia", "Liam", "Sofia", "Noah", "Amara", "Ethan", "Priya", "Mateo", "Hannah", "Jamal",
  "Chloe", "Diego", "Grace", "Omar", "Nora", "Caleb", "Mei", "Andre", "Tessa", "Rafael",
  "Zoe", "Isaac", "Lena", "Marcus", "Aisha", "Owen", "Camila", "Theo", "Naomi", "Victor",
  "Ruth", "Kenji", "Maya", "Felix", "Imani", "Sam", "Elena", "Dev", "Carmen", "Jonah",
] as const;

const LAST = [
  "Alvarez", "Brooks", "Chen", "Dawson", "Edwards", "Fischer", "Garcia", "Hughes", "Ibrahim",
  "Jensen", "Kowalski", "Lopez", "Morris", "Nguyen", "Okafor", "Park", "Quinn", "Reyes",
  "Singh", "Turner", "Underwood", "Vasquez", "Walker", "Xu", "Young", "Zimmerman", "Bell",
  "Cohen", "Delgado", "Ellis", "Foster", "Grant", "Hayes", "Ito", "Jordan", "Khan", "Larson",
  "Mendez", "Nash", "Ortiz",
] as const;

type Service = { name: string; reason: string; valueCents: number; weight: number };

const SERVICES: readonly Service[] = [
  { name: "Cleaning & exam", reason: "Teeth cleaning and checkup", valueCents: 18_000, weight: 30 },
  { name: "New patient visit", reason: "New patient exam and x-rays", valueCents: 26_000, weight: 18 },
  { name: "Tooth pain evaluation", reason: "Tooth pain, wants to be seen soon", valueCents: 38_000, weight: 14 },
  { name: "Children's checkup", reason: "Checkup for their child", valueCents: 14_000, weight: 12 },
  { name: "Whitening consultation", reason: "Interested in teeth whitening", valueCents: 45_000, weight: 9 },
  { name: "Crown follow-up", reason: "Follow-up after a crown", valueCents: 125_000, weight: 9 },
  { name: "Invisalign consultation", reason: "Asking about Invisalign", valueCents: 520_000, weight: 8 },
];

/** [label, summary (third person), what the AI says, what the caller says (first person)] */
const TRANSFER_REASONS: ReadonlyArray<readonly [string, string, string, string]> = [
  ["Billing question", "wants to dispute a charge on their last statement", "I'm going to connect you with our billing team so they can look at your statement.", "Hi, there's a charge on my last statement that I don't think is right."],
  ["Wants to speak with a dentist", "has questions about their x-ray results", "I can't discuss results, so I'll put you through to the front desk right now.", "Hi, I'd like to talk to someone about my x-ray results."],
  ["Insurance pre-authorization", "needs help with a pre-authorization for a procedure", "That's best handled by our insurance coordinator. One moment while I transfer you.", "Hi, my insurance needs a pre-authorization for a procedure and I'm not sure what to do."],
  ["Upset about a past visit", "is unhappy about their wait time at the last visit and asked for a person", "I'm sorry about that. Let me get you to someone who can help right away.", "Hi, I waited almost an hour at my last visit and I'd like to speak to a real person."],
  ["Possible emergency", "reports heavy bleeding after an extraction", "That sounds urgent. If it gets worse, please call 911. I'm transferring you to our clinical staff now.", "Hi, I had a tooth pulled this morning and it won't stop bleeding."],
];

/** [label, summary (third person), what the caller says (first person)] */
const FOLLOW_UP_REASONS: ReadonlyArray<readonly [string, string, string]> = [
  ["Wants pricing for Invisalign", "asked what Invisalign costs and wasn't ready to book", "Hi, I'm curious what Invisalign costs. I'm not ready to schedule anything yet."],
  ["Insurance coverage question", "asked whether their plan is accepted and wants a callback with details", "Hi, do you take Cigna? I'd like someone to call me with the details."],
  ["Needs to reschedule", "can't make their appointment and wants staff to find a new time", "Hi, I can't make my appointment this week and need to move it."],
  ["Called after hours", "called outside office hours and asked for a callback", "Hi, I'd like someone to call me back about scheduling a visit."],
  ["Comparing practices", "is comparing dentists and wants a callback about new-patient availability", "Hi, I'm looking for a new dentist and wondering if you're taking new patients."],
  ["Records request", "asked for a copy of their records to be sent to another office", "Hi, I need my dental records sent to my new dentist."],
  ["Not ready to book", "asked about a root canal but preferred to decide later", "Hi, my dentist said I might need a root canal. I just want to understand it before I book."],
];

const SLOT_PHRASES = [
  "Tuesday at 9:30 AM", "Wednesday at 2:00 PM", "Thursday at 10:15 AM", "Friday at 8:30 AM",
  "Monday at 3:45 PM", "Tuesday at 1:15 PM", "Thursday at 4:00 PM", "Wednesday at 11:00 AM",
] as const;

// ---------------------------------------------------------------------------
// Transcript builders
// ---------------------------------------------------------------------------

/** Spreads turns evenly across the call so each has a plausible timestamp. */
function timed(turns: Array<[TranscriptTurn["role"], string]>, duration: number): TranscriptTurn[] {
  const last = Math.max(turns.length - 1, 1);
  return turns.map(([role, text], i) => ({
    role,
    text,
    at: Math.round((i / last) * Math.max(duration - 6, 1)),
  }));
}

function firstName(name: string | null) {
  return name ? name.split(" ")[0] : "there";
}

function bookedTranscript(r: Rand, name: string, phone: string, svc: Service, slot: string, duration: number) {
  const last4 = phone.slice(-4);
  return timed(
    [
      ["ai", AGENT.greeting],
      ["caller", `Hi, I'd like to schedule an appointment. ${svc.reason}.`],
      ["ai", "Happy to help with that. Can I get your full name?"],
      ["caller", `${name}.`],
      ["ai", `Thanks, ${firstName(name)}. Is the number you're calling from, ending in ${last4}, the best one to reach you?`],
      ["caller", pick(r, ["Yes, that's the one.", "Yep, that works.", "Yes, please use that."])],
      ["ai", `I have ${slot} open. Would that work?`],
      ["caller", pick(r, ["That works great.", "Perfect, book it.", "Yes, that's fine."])],
      ["ai", `You're booked for ${slot} for a ${svc.name.toLowerCase()}. I'll text you a confirmation now. Is there anything else I can help with?`],
      ["caller", pick(r, ["No, that's everything. Thank you!", "Nope, thanks so much.", "That's all, thank you."])],
      ["ai", "Wonderful. We'll see you then. Have a great day!"],
    ],
    duration,
  );
}

function transferTranscript(name: string | null, callerLine: string, aiLine: string, duration: number) {
  return timed(
    [
      ["ai", AGENT.greeting],
      ["caller", callerLine],
      ["ai", `I understand. ${aiLine}`],
      ["caller", "Okay, thank you."],
      ["ai", `Transferring you now${name ? `, ${firstName(name)}` : ""}. Please hold.`],
    ],
    duration,
  );
}

function followUpTranscript(r: Rand, name: string | null, phone: string, callerLine: string, afterHours: boolean, duration: number) {
  const turns: Array<[TranscriptTurn["role"], string]> = [
    [
      "ai",
      afterHours
        ? "Thanks for calling Summit Family Dental. Our office is closed right now, but I can take your details and have someone call you back. How can I help?"
        : AGENT.greeting,
    ],
    ["caller", callerLine],
    ["ai", name ? `Thanks, ${firstName(name)}. I'll make sure the team sees this.` : "I can help get that to the team. May I have your name?"],
  ];
  if (!name) turns.push(["caller", pick(r, ["Sure, it's " + pick(r, FIRST) + ".", "I'd rather not say, sorry."])]);
  turns.push(
    ["ai", `What's the best number for a call back? I have the number you're calling from, ending in ${phone.slice(-4)}.`],
    ["caller", "That one is fine."],
    ["ai", "Got it. Someone will call you back the next business morning. Thanks for calling Summit Family Dental."],
  );
  return timed(turns, duration);
}

// ---------------------------------------------------------------------------
// Generator
// ---------------------------------------------------------------------------

const DAY_MS = 86_400_000;

export function generateSeed(now: Date = new Date(), days = 30, seed = 20261223) {
  const r = rng(seed);
  const calls: SeedCall[] = [];
  const appointments: SeedAppointment[] = [];

  let n = 0;
  for (let d = days - 1; d >= 0; d--) {
    const day = new Date(now.getTime() - d * DAY_MS);
    const dow = day.getDay(); // 0 = Sunday
    const progress = (days - 1 - d) / (days - 1); // 0 oldest -> 1 today

    // Volume grows ~35% across the month, with weekends much quieter.
    const base = 13 + progress * 6;
    const dayFactor = dow === 0 ? 0.15 : dow === 6 ? 0.4 : 1;
    const count = Math.max(1, Math.round((base + int(r, -3, 3)) * dayFactor));

    for (let i = 0; i < count; i++) {
      n += 1;
      const afterHours = r() < (dow === 0 || dow === 6 ? 0.85 : 0.14);

      const hour = afterHours
        ? pick(r, [6, 7, 17, 18, 19, 20, 21])
        : weighted(r, [[8, 8], [9, 12], [10, 12], [11, 10], [12, 6], [13, 9], [14, 11], [15, 10], [16, 8]]);
      const started = new Date(day);
      started.setHours(hour, int(r, 0, 59), int(r, 0, 59), 0);
      if (started.getTime() > now.getTime()) started.setTime(now.getTime() - int(r, 5, 90) * 60_000);

      // Outcome mix. After-hours calls rarely book; in-hours calls mostly do.
      const outcome: Outcome = afterHours
        ? weighted(r, [["FOLLOW_UP", 78], ["BOOKED", 18], ["TRANSFERRED", 4]])
        : weighted(r, [["BOOKED", 52], ["FOLLOW_UP", 30], ["TRANSFERRED", 18]]);

      const hasName = r() < 0.9;
      const name = hasName ? `${pick(r, FIRST)} ${pick(r, LAST)}` : null;
      const phone = `+1303555${String(int(r, 100, 199)).padStart(4, "0")}`; // 555-0100..0199 is reserved for fiction
      const id = `call_seed_${String(n).padStart(4, "0")}`;

      let duration: number;
      let sentiment: SentimentValue;
      let reason: string;
      let summary: string;
      let transcript: TranscriptTurn[];

      if (outcome === "BOOKED") {
        duration = int(r, 130, 330);
        sentiment = weighted(r, [["POSITIVE", 74], ["NEUTRAL", 24], ["NEGATIVE", 2]]);
        const svc = weighted(r, SERVICES.map((s) => [s, s.weight] as const));
        const bookedName = name ?? `${pick(r, FIRST)} ${pick(r, LAST)}`;
        const slot = pick(r, SLOT_PHRASES);
        reason = svc.reason;
        summary = `${bookedName} booked a ${svc.name.toLowerCase()} for ${slot}. Confirmation text sent.`;
        transcript = bookedTranscript(r, bookedName, phone, svc, slot, duration);

        const callEnd = new Date(started.getTime() + duration * 1000);
        const scheduledFor = new Date(callEnd.getTime() + int(r, 1, 14) * DAY_MS);
        scheduledFor.setHours(pick(r, [8, 9, 10, 11, 13, 14, 15, 16]), pick(r, [0, 15, 30, 45]), 0, 0);
        const past = scheduledFor.getTime() < now.getTime();
        const status: ApptStatus = past
          ? weighted<ApptStatus>(r, [["COMPLETED", 85], ["NO_SHOW", 6], ["CANCELED", 9]])
          : weighted<ApptStatus>(r, [["SCHEDULED", 94], ["CANCELED", 6]]);

        appointments.push({
          id: `appt_seed_${String(n).padStart(4, "0")}`,
          callLogId: id,
          customerName: bookedName,
          customerPhone: phone,
          customerEmail: r() < 0.55 ? `${bookedName.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com` : null,
          service: svc.name,
          scheduledFor,
          status,
          estimatedValueCents: svc.valueCents,
        });
        calls.push(finish(id, bookedName, phone, started, duration, outcome, sentiment, reason, summary, transcript));
        continue;
      }

      if (outcome === "TRANSFERRED") {
        duration = int(r, 55, 190);
        sentiment = weighted(r, [["NEGATIVE", 38], ["NEUTRAL", 50], ["POSITIVE", 12]]);
        const [label, detail, aiLine, callerLine] = pick(r, TRANSFER_REASONS);
        reason = label;
        summary = `${name ?? "Caller"} ${detail}. Transferred to the front desk.`;
        transcript = transferTranscript(name, callerLine, aiLine, duration);
      } else {
        duration = afterHours ? int(r, 28, 85) : int(r, 45, 150);
        sentiment = weighted(r, [["NEUTRAL", 68], ["POSITIVE", 22], ["NEGATIVE", 10]]);
        const [label, detail, callerLine] = afterHours && r() < 0.5 ? FOLLOW_UP_REASONS[3] : pick(r, FOLLOW_UP_REASONS);
        reason = label;
        summary = `${name ?? "Caller"} ${detail}. Details captured for a call back.`;
        transcript = followUpTranscript(r, name, phone, callerLine, afterHours, duration);
      }

      calls.push(finish(id, name, phone, started, duration, outcome, sentiment, reason, summary, transcript));
    }
  }

  return { calls, appointments };
}

function finish(
  id: string,
  callerName: string | null,
  callerNumber: string,
  startedAt: Date,
  durationSeconds: number,
  outcome: Outcome,
  sentiment: SentimentValue,
  reason: string,
  summary: string,
  transcript: TranscriptTurn[],
): SeedCall {
  return {
    id,
    externalCallId: `prov_${id}`,
    callerName,
    callerNumber,
    startedAt,
    endedAt: new Date(startedAt.getTime() + durationSeconds * 1000),
    durationSeconds,
    outcome,
    sentiment,
    reason,
    summary,
    transcript,
    // No audio files exist yet. The dashboard drawer must handle a missing recording.
    recordingUrl: null,
  };
}
