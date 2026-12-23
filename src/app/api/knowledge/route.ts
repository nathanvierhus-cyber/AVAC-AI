import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireWorkspace } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { CATEGORIES } from "@/lib/knowledge";
import { syncAssistantFor } from "@/lib/voice-sync";

const createSchema = z.object({
  items: z.array(z.object({
    category: z.enum(CATEGORIES),
    title: z.string().min(1).max(120),
    content: z.string().min(1).max(2000),
    source: z.enum(["WEBSITE", "FILE", "MANUAL"]).default("MANUAL"),
    sourceRef: z.string().max(300).nullish(),
  })).min(1).max(60),
});

export async function GET() {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const items = await getDb().knowledgeItem.findMany({ where: { agentConfigId: ws.agentConfig.id }, orderBy: { createdAt: "asc" } });
  return NextResponse.json({ items });
}

/** Saves facts the owner reviewed (from a scrape, an upload, or typed in). */
export async function POST(req: NextRequest) {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid facts." }, { status: 400 });
  const db = getDb();
  const total = await db.knowledgeItem.count({ where: { agentConfigId: ws.agentConfig.id } });
  if (total + parsed.data.items.length > 300) return NextResponse.json({ error: "You've reached the limit of 300 facts. Delete some first." }, { status: 400 });
  await db.knowledgeItem.createMany({ data: parsed.data.items.map((i) => ({ ...i, sourceRef: i.sourceRef ?? null, agentConfigId: ws.agentConfig.id })) });
  const items = await db.knowledgeItem.findMany({ where: { agentConfigId: ws.agentConfig.id }, orderBy: { createdAt: "asc" } });
  void syncAssistantFor(ws.id, { onlyIfExists: true });
  return NextResponse.json({ items });
}
