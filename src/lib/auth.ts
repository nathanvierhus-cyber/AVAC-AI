import "server-only";
import { randomBytes } from "node:crypto";
import { auth, currentUser } from "@clerk/nextjs/server";
import { authEnabled } from "@/lib/auth-config";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { SMS_TRIGGERS, TRIGGER_META } from "@/lib/sms";
import { DEFAULT_HOURS, DEFAULT_SYSTEM_PROMPT, DEFAULT_TRANSFER_RULES, DEFAULT_VOICE, defaultGreeting } from "@/lib/agent-defaults";

async function load(userId: string) {
  return getDb().workspace.findUnique({ where: { userId }, include: { agentConfig: true } });
}

/** Local dev without Clerk keys: the seeded demo workspace. Never used in production. */
async function demoWorkspace() {
  if (process.env.NODE_ENV === "production") return null;
  const ws = await getDb().workspace.findFirst({ orderBy: { createdAt: "asc" }, include: { agentConfig: true } });
  return ws?.agentConfig ? { ...ws, agentConfig: ws.agentConfig } : null;
}

/**
 * The signed-in user's workspace, created on first visit. Returns null when nobody is signed in.
 * Every query for private data must start from this, never from an id sent by the browser.
 */
export async function getOrCreateWorkspace() {
  if (!authEnabled) return demoWorkspace();
  const { userId } = await auth();
  if (!userId) return null;

  const existing = await load(userId);
  if (existing?.agentConfig) return { ...existing, agentConfig: existing.agentConfig };

  const user = await currentUser();
  const email = user?.primaryEmailAddress?.emailAddress ?? null;
  const name = user?.firstName ? `${user.firstName}'s business` : "My business";
  const db = getDb();
  const baseSlug = `ws-${userId.slice(-12).toLowerCase()}`;
  let ws: Awaited<ReturnType<typeof load>> = null;
  for (let attempt = 0; !ws && attempt < 5; attempt++) {
    const slug = attempt === 0 ? baseSlug : `${baseSlug}-${randomBytes(3).toString("hex")}`;
    try {
      await db.workspace.upsert({
        where: { userId },
        update: {},
        create: { userId, ownerEmail: email, name, slug },
      });
    } catch (e) {
      // Either we lost a race (the workspace now exists) or the slug is taken (retry with a suffix).
      if (!(e instanceof Error && "code" in e && e.code === "P2002")) throw e;
    }
    ws = await load(userId);
  }
  if (!ws) throw new Error("Workspace could not be created");
  if (!ws.agentConfig) {
    await db.agentConfig.create({
      data: {
        workspaceId: ws.id,
        businessHours: DEFAULT_HOURS,
        systemPrompt: DEFAULT_SYSTEM_PROMPT,
        greeting: defaultGreeting(ws.name),
        transferRules: DEFAULT_TRANSFER_RULES,
        voiceId: DEFAULT_VOICE.id,
        voiceName: DEFAULT_VOICE.name,
        smsTemplates: {
          create: SMS_TRIGGERS.map((trigger) => ({ trigger, body: TRIGGER_META[trigger].defaultBody })),
        },
      },
    }).catch((e: unknown) => {
      if (!(e instanceof Error && "code" in e && e.code === "P2002")) throw e;
    });
  }
  const full = await load(userId);
  if (!full?.agentConfig) throw new Error("Agent config could not be created");
  return { ...full, agentConfig: full.agentConfig };
}

/** For route handlers: the workspace, or a 401 response to return as-is. */
export async function requireWorkspace() {
  const ws = await getOrCreateWorkspace();
  if (!ws) return { ws: null, response: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  return { ws, response: null } as const;
}
