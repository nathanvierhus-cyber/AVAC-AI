import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireWorkspace } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { SMS_TRIGGERS } from "@/lib/sms";
import { syncAssistantFor } from "@/lib/voice-sync";

const hoursSlot = z.object({ open: z.string().regex(/^\d{2}:\d{2}$/), close: z.string().regex(/^\d{2}:\d{2}$/) }).nullable();

const patchSchema = z.object({
  businessName: z.string().min(1).max(120).optional(),
  websiteUrl: z.string().url().max(300).nullable().optional(),
  timezone: z.string().min(1).max(60).optional(),
  businessHours: z.record(z.string(), hoursSlot).optional(),
  systemPrompt: z.string().min(1).max(6000).optional(),
  greeting: z.string().min(1).max(500).optional(),
  transferRules: z.string().min(1).max(2000).optional(),
  transferPhone: z.string().regex(/^\+[1-9]\d{7,14}$/, "Use international format, like +13035550142.").nullable().optional(),
  voiceId: z.string().min(1).max(60).optional(),
  voiceName: z.string().min(1).max(60).optional(),
  schedulingEnabled: z.boolean().optional(),
  smsFollowUpEnabled: z.boolean().optional(),
  requiredLeadFields: z.array(z.enum(["NAME", "EMAIL", "PHONE", "REASON"])).optional(),
  calendarLink: z.string().url().max(300).nullable().optional(),
  roiHourlyRateCents: z.number().int().min(0).max(100_000).optional(),
  roiCustomerLtvCents: z.number().int().min(0).max(100_000_000).optional(),
  roiAdminMinutesPerBooking: z.number().int().min(0).max(240).optional(),
  smsTemplates: z.array(z.object({ trigger: z.enum(SMS_TRIGGERS), body: z.string().min(1).max(480), enabled: z.boolean() })).max(3).optional(),
});

export async function GET() {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const [cfg, items, templates] = await Promise.all([
    getDb().agentConfig.findUniqueOrThrow({ where: { id: ws.agentConfig.id } }),
    getDb().knowledgeItem.count({ where: { agentConfigId: ws.agentConfig.id } }),
    getDb().smsTemplate.findMany({ where: { agentConfigId: ws.agentConfig.id } }),
  ]);
  return NextResponse.json({ businessName: ws.name, timezone: ws.timezone, config: cfg, smsTemplates: templates, knowledgeCount: items });
}

/** Saves settings. If the phone assistant exists it is updated too, so the live line matches what the owner just saved. */
export async function PATCH(req: NextRequest) {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid settings." }, { status: 400 });
  const { businessName, websiteUrl, timezone, smsTemplates, ...cfgFields } = parsed.data;
  const db = getDb();

  await db.$transaction(async (tx) => {
    if (businessName !== undefined || websiteUrl !== undefined || timezone !== undefined) {
      await tx.workspace.update({ where: { id: ws.id }, data: { name: businessName, websiteUrl, timezone } });
    }
    if (Object.keys(cfgFields).length) await tx.agentConfig.update({ where: { id: ws.agentConfig.id }, data: cfgFields });
    for (const t of smsTemplates ?? []) {
      await tx.smsTemplate.upsert({
        where: { agentConfigId_trigger: { agentConfigId: ws.agentConfig.id, trigger: t.trigger } },
        update: { body: t.body, enabled: t.enabled },
        create: { agentConfigId: ws.agentConfig.id, trigger: t.trigger, body: t.body, enabled: t.enabled },
      });
    }
  });

  const sync = await syncAssistantFor(ws.id, { onlyIfExists: true });
  return NextResponse.json({ ok: true, phoneSync: sync });
}
