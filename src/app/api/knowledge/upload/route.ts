import { NextResponse, type NextRequest } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";
import { requireWorkspace } from "@/lib/auth";
import { guardAiRoute } from "@/lib/rate-limit";
import { extractFacts } from "@/lib/knowledge";

const MAX_BYTES = 4 * 1024 * 1024; // stays under the 4.5 MB request limit

/** Reads a .pdf or .txt and returns suggested facts. Nothing is saved until the owner confirms. */
export async function POST(req: NextRequest) {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const limited = guardAiRoute(req, ws, "upload");
  if (limited) return limited;
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "That file is over 4 MB. Split it or paste the key parts instead." }, { status: 413 });
  const name = file.name.toLowerCase();
  const isPdf = name.endsWith(".pdf") && file.type !== "text/plain";
  if (!isPdf && !name.endsWith(".txt")) return NextResponse.json({ error: "Only .pdf and .txt files are supported." }, { status: 415 });

  let text: string;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (isPdf) {
      if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") return NextResponse.json({ error: "That file isn't a valid PDF." }, { status: 415 });
      const pdf = await getDocumentProxy(bytes);
      text = (await extractText(pdf, { mergePages: true })).text;
    } else {
      text = new TextDecoder().decode(bytes);
    }
  } catch {
    return NextResponse.json({ error: "Couldn't read that file. If it's a scanned PDF, paste the text instead." }, { status: 422 });
  }
  text = text.replace(/\s+/g, " ").trim();
  if (text.length < 40) return NextResponse.json({ error: "No readable text found in that file." }, { status: 422 });
  const { facts, method } = await extractFacts(text);
  return NextResponse.json({ fileName: file.name, method, facts });
}
