import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";
import { SMS_TRIGGERS, TRIGGER_META, renderSms } from "../src/lib/sms";
import { AGENT, WORKSPACE, generateSeed } from "./seed-data";

const CALENDAR_LINK = "https://summitfamilydental.example/book";

/**
 * Loads a demo workspace with 30 days of realistic receptionist calls.
 * Safe to re-run: it replaces the demo workspace (matched by slug) and leaves
 * every other workspace alone. Run with:  npm run db:seed
 */
async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env first.");
  }

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const { calls, appointments } = generateSeed();

    // Deleting the workspace cascades to its agent config, calls and appointments.
    await db.workspace.deleteMany({ where: { slug: WORKSPACE.slug } });

    const workspace = await db.workspace.create({
      data: {
        ...WORKSPACE,
        agentConfig: {
          create: {
            status: AGENT.status,
            launchedAt: new Date(Date.now() - 30 * 86_400_000),
            businessHours: AGENT.businessHours as Prisma.InputJsonValue,
            knowledgeBase: AGENT.knowledgeBase,
            systemPrompt: AGENT.systemPrompt,
            greeting: AGENT.greeting,
            transferRules: AGENT.transferRules,
            transferPhone: AGENT.transferPhone,
            voiceId: AGENT.voiceId,
            voiceName: AGENT.voiceName,
            schedulingEnabled: AGENT.schedulingEnabled,
            smsFollowUpEnabled: AGENT.smsFollowUpEnabled,
            requiredLeadFields: [...AGENT.requiredLeadFields],
            calendarLink: CALENDAR_LINK,
            smsTemplates: {
              create: SMS_TRIGGERS.map((trigger) => ({ trigger, body: TRIGGER_META[trigger].defaultBody, enabled: true })),
            },
          },
        },
      },
    });

    await db.callLog.createMany({
      data: calls.map((c) => ({
        ...c,
        workspaceId: workspace.id,
        transcript: c.transcript as unknown as Prisma.InputJsonValue,
      })),
    });

    await db.appointment.createMany({
      data: appointments.map((a) => ({ ...a, workspaceId: workspace.id })),
    });

    // Follow-up texts for seeded calls. They are SIMULATED: no SMS provider is connected,
    // and these numbers are fictional, so nothing is ever sent.
    const callRows = await db.callLog.findMany({ where: { workspaceId: workspace.id }, select: { id: true, callerName: true, callerNumber: true, outcome: true, endedAt: true } });
    const smsLogs: Prisma.SmsLogCreateManyInput[] = [];
    for (const c of callRows) {
      const trigger = c.outcome === "BOOKED" ? "APPOINTMENT_BOOKED" : c.outcome === "TRANSFERRED" ? "TRANSFERRED_TO_OPERATOR" : null;
      if (!trigger) continue;
      smsLogs.push({
        workspaceId: workspace.id,
        callLogId: c.id,
        trigger,
        toNumber: c.callerNumber,
        body: renderSms(TRIGGER_META[trigger].defaultBody, { name: c.callerName, business: WORKSPACE.name, calendarLink: CALENDAR_LINK }),
        status: "SIMULATED",
        sentAt: new Date((c.endedAt ?? new Date()).getTime() + 20_000),
      });
    }
    await db.smsLog.createMany({ data: smsLogs });

    const booked = calls.filter((c) => c.outcome === "BOOKED").length;
    const transferred = calls.filter((c) => c.outcome === "TRANSFERRED").length;
    console.log(
      `Seeded "${WORKSPACE.name}": ${calls.length} calls ` +
        `(${booked} booked, ${transferred} transferred, ${calls.length - booked - transferred} follow-up), ` +
        `${appointments.length} appointments, ${smsLogs.length} simulated follow-up texts.`,
    );
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
