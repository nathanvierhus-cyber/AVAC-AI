import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/auth";
import { getAnalytics } from "@/lib/analytics";

export async function GET() {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const data = await getAnalytics(ws.id, ws.timezone, ws.agentConfig.businessHours as never);
  return NextResponse.json(data);
}
