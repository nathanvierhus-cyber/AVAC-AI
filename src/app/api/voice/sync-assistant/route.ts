import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/auth";
import { syncAssistantFor } from "@/lib/voice-sync";

export async function POST() {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const result = await syncAssistantFor(ws.id);
  return NextResponse.json(result, { status: result.status === "failed" ? 502 : 200 });
}
