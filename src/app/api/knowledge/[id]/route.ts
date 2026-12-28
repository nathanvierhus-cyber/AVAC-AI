import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireWorkspace } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { CATEGORIES } from "@/lib/knowledge";
import { syncAssistantFor } from "@/lib/voice-sync";

const patchSchema = z.object({
  category: z.enum(CATEGORIES).optional(),
  title: z.string().min(1).max(120).optional(),
  content: z.string().min(1).max(2000).optional(),
  enabled: z.boolean().optional(),
});

/** Only touches an item that belongs to the signed-in user's agent; anything else is a 404. */
async function owned(id: string, agentConfigId: string) {
  return getDb().knowledgeItem.findFirst({ where: { id, agentConfigId }, select: { id: true } });
}

export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/knowledge/[id]">) {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const { id } = await ctx.params;
  if (!(await owned(id, ws.agentConfig.id))) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid change." }, { status: 400 });
  const item = await getDb().knowledgeItem.update({ where: { id }, data: parsed.data });
  void syncAssistantFor(ws.id, { onlyIfExists: true });
  return NextResponse.json({ item });
}

export async function DELETE(_req: NextRequest, ctx: RouteContext<"/api/knowledge/[id]">) {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const { id } = await ctx.params;
  if (!(await owned(id, ws.agentConfig.id))) return NextResponse.json({ error: "Not found." }, { status: 404 });
  await getDb().knowledgeItem.delete({ where: { id } });
  void syncAssistantFor(ws.id, { onlyIfExists: true });
  return NextResponse.json({ ok: true });
}
