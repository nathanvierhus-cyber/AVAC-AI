import "server-only";
import { isLaterWindow, monthlyWindowStart } from "@/lib/billing-window";
import { getDb } from "@/lib/db";
import { renderSms, type SmsTriggerKey } from "@/lib/sms";
import { setNumberAssistant, vapiConfigured } from "@/lib/vapi";
import type { CallOutcome, Prisma, Sentiment } from "@/generated/prisma/client";

export type Turn = { role: "ai" | "caller"; text: string; at: number };

export type CompletedCall = {
  externalCallId: string;
  callerNumber: string;
  callerName?: string | null;
  startedAt: Date;
  endedAt?: Date | null;
  durationSeconds: number;
  outcome: CallOutcome;
  sentiment?: Sentiment;
  reason?: string | null;
  summary?: string | null;
  transcript: Turn[];
  recordingUrl?: string | null;
  appointment?: { service: string; scheduledFor: Date; customerEmail?: string | null; valueCents?: number } | null;
};

const TRIGGER_FOR: Partial<Record<CallOutcome, SmsTriggerKey>> = {
  BOOKED: "APPOINTMENT_BOOKED",
  TRANSFERRED: "TRANSFERRED_TO_OPERATOR",
  HUNG_UP: "CALLER_HUNG_UP_EARLY",
};

/**
 * Saves a finished call and everything that follows from it: the booking, the follow-up text,
 * the minutes used. Safe to run twice for the same call (provider retries): the second run does nothing.
 */
export async function ingestCompletedCall(workspaceId: string, call: CompletedCall) {
  const db = getDb();
  const dup = await db.callLog.findUnique({ where: { externalCallId: call.externalCallId }, select: { id: true } });
  if (dup) return { duplicate: true as const, callLogId: dup.id };

  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, include: { agentConfig: { include: { smsTemplates: true } } } });
  const cfg = ws.agentConfig;
  const trigger = TRIGGER_FOR[call.outcome];
  const template = trigger && cfg?.smsFollowUpEnabled ? cfg.smsTemplates.find((t) => t.trigger === trigger && t.enabled) : undefined;

  let callLogId: string;
  try {
    callLogId = await db.$transaction(async (tx) => {
      const created = await tx.callLog.create({
        data: {
          workspaceId,
          externalCallId: call.externalCallId,
          callerName: call.callerName ?? null,
          callerNumber: call.callerNumber,
          startedAt: call.startedAt,
          endedAt: call.endedAt ?? null,
          durationSeconds: call.durationSeconds,
          outcome: call.outcome,
          sentiment: call.sentiment ?? "NEUTRAL",
          reason: call.reason ?? null,
          summary: call.summary ?? null,
          transcript: call.transcript,
          recordingUrl: call.recordingUrl ?? null,
        },
      });
      if (call.outcome === "BOOKED" && call.appointment) {
        await tx.appointment.create({
          data: {
            workspaceId,
            callLogId: created.id,
            customerName: call.callerName ?? "Caller",
            customerPhone: call.callerNumber,
            customerEmail: call.appointment.customerEmail ?? null,
            service: call.appointment.service,
            scheduledFor: call.appointment.scheduledFor,
            estimatedValueCents: call.appointment.valueCents ?? 0,
          },
        });
      }
      if (template && trigger) {
        await tx.smsLog.create({
          data: {
            workspaceId,
            callLogId: created.id,
            trigger,
            toNumber: call.callerNumber,
            // No SMS provider is connected yet, so this is recorded, not delivered.
            status: "SIMULATED",
            body: renderSms(template.body, { name: call.callerName, business: ws.name, calendarLink: cfg?.calendarLink }),
          },
        });
      }
      await resetMinutesIfNewMonth(tx, workspaceId);
      await tx.workspace.update({ where: { id: workspaceId }, data: { minutesUsed: { increment: call.durationSeconds / 60 } } });
      return created.id;
    });
  } catch (e) {
    if (e instanceof Error && "code" in e && e.code === "P2002") {
      const again = await db.callLog.findUnique({ where: { externalCallId: call.externalCallId }, select: { id: true } });
      if (again) return { duplicate: true as const, callLogId: again.id };
    }
    throw e;
  }

  await enforceMinuteLimit(workspaceId);
  return { duplicate: false as const, callLogId };
}

/** Zeroes minutesUsed when a paid workspace has entered a new monthly window. No webhook fires monthly on annual plans. */
async function resetMinutesIfNewMonth(db: Pick<Prisma.TransactionClient, "workspace">, workspaceId: string) {
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: { planTier: true, currentPeriodStart: true, billingAnchorDay: true } });
  if (ws.planTier === "FREE_TRIAL" || !ws.currentPeriodStart) return;
  const window = monthlyWindowStart(ws.currentPeriodStart, new Date(), ws.billingAnchorDay);
  if (!isLaterWindow(window, ws.currentPeriodStart)) return;
  // Matching on the old value means two concurrent calls cannot both reset.
  await db.workspace.updateMany({ where: { id: workspaceId, currentPeriodStart: ws.currentPeriodStart }, data: { currentPeriodStart: window, minutesUsed: 0 } });
}

/** Stops the AI answering once the plan's minutes are used up. Agency (unlimited) never stops. */
export async function enforceMinuteLimit(workspaceId: string) {
  const db = getDb();
  await resetMinutesIfNewMonth(db, workspaceId);
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, include: { agentConfig: true } });
  const cfg = ws.agentConfig;
  if (!cfg || cfg.status !== "LIVE" || ws.planTier === "AGENCY" || ws.minutesUsed < ws.minutesIncluded) return;
  await db.agentConfig.update({ where: { id: cfg.id }, data: { status: "PAUSED" } });
  if (cfg.vapiPhoneNumberId && vapiConfigured()) {
    await setNumberAssistant(cfg.vapiPhoneNumberId, null).catch((e) => console.error("Could not pause phone line:", e));
  }
}
