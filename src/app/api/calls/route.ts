import { NextResponse, type NextRequest } from "next/server";
import { requireWorkspace } from "@/lib/auth";
import { getDb } from "@/lib/db";

/** Most recent calls for the signed-in workspace, with follow-up texts. Pass ?cursor=<id> for the next page. */
export async function GET(req: NextRequest) {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const cursor = req.nextUrl.searchParams.get("cursor");
  const take = 25;
  const rows = await getDb().callLog.findMany({
    where: { workspaceId: ws.id },
    orderBy: [{ startedAt: "desc" }, { id: "desc" }],
    take: take + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { smsLogs: { orderBy: { sentAt: "asc" } }, appointment: { select: { service: true, scheduledFor: true } } },
  });
  const next = rows.length > take ? rows[take - 1].id : null;
  return NextResponse.json({ calls: rows.slice(0, take), nextCursor: next });
}
