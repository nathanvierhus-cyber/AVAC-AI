import "server-only";
import { getDb } from "@/lib/db";
import { buildSystemPrompt } from "@/lib/prompt";
import { upsertAssistant, vapiConfigured } from "@/lib/vapi";

export type SyncResult = { status: "synced" | "skipped" | "failed"; assistantId?: string; message?: string };

/** Pushes the saved agent settings to the live phone assistant. Never throws: saving settings must not fail because the phone service is down. */
export async function syncAssistantFor(workspaceId: string, opts: { onlyIfExists?: boolean } = {}): Promise<SyncResult> {
  if (!vapiConfigured()) return { status: "skipped", message: "Phone service isn't configured." };
  const db = getDb();
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, include: { agentConfig: true } });
  const cfg = ws.agentConfig;
  if (!cfg) return { status: "skipped" };
  if (opts.onlyIfExists && !cfg.vapiAssistantId) return { status: "skipped", message: "No phone assistant yet." };
  try {
    const items = await db.knowledgeItem.findMany({ where: { agentConfigId: cfg.id, enabled: true }, orderBy: { createdAt: "asc" } });
    const id = await upsertAssistant(cfg.vapiAssistantId, {
      businessName: ws.name,
      systemPrompt: buildSystemPrompt(ws.name, cfg, items),
      greeting: cfg.greeting,
      voiceId: cfg.voiceId,
      transferPhone: cfg.transferPhone,
      transferRules: cfg.transferRules,
    });
    if (id !== cfg.vapiAssistantId) await db.agentConfig.update({ where: { id: cfg.id }, data: { vapiAssistantId: id } });
    return { status: "synced", assistantId: id };
  } catch (e) {
    console.error("Assistant sync failed:", e instanceof Error ? e.message : e);
    return { status: "failed", message: "We saved your settings, but couldn't update the live phone line. Try again in a minute." };
  }
}
