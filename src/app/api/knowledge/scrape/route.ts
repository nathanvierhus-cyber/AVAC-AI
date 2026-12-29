import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireWorkspace } from "@/lib/auth";
import { guardAiRoute } from "@/lib/rate-limit";
import { extractFacts, htmlToText } from "@/lib/knowledge";
import { FetchBlockedError, fetchPublicPage } from "@/lib/net-guard";

const bodySchema = z.object({ url: z.string().min(3).max(500) });

/** Reads a public web page and returns suggested facts. Nothing is saved until the owner confirms. */
export async function POST(req: NextRequest) {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const limited = guardAiRoute(req, ws, "scrape");
  if (limited) return limited;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter your website address." }, { status: 400 });
  const raw = /^https?:\/\//i.test(parsed.data.url) ? parsed.data.url : `https://${parsed.data.url}`;
  try {
    const { finalUrl, html } = await fetchPublicPage(raw);
    const { title, text } = htmlToText(html);
    if (text.length < 80) return NextResponse.json({ error: "That page has hardly any readable text. It may load its content with scripts. Try a page like /services or /about." }, { status: 422 });
    const { facts, method } = await extractFacts(text);
    return NextResponse.json({ url: finalUrl, title, method, facts });
  } catch (e) {
    if (e instanceof FetchBlockedError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("Scrape failed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Couldn't read that page. Check the address and try again." }, { status: 502 });
  }
}
