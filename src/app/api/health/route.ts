// Railway polls this path (see railway.json) to decide whether a deploy is healthy.
// It deliberately does not touch the database, so a slow database can't fail a deploy.
export function GET() {
  return Response.json({ status: "ok" });
}
