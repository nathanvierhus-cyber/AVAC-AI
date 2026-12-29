import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireWorkspace } from "@/lib/auth";
import { guardAiRoute } from "@/lib/rate-limit";
import { getEleven, MODEL_ID } from "@/lib/elevenlabs";

const bodySchema = z.object({ voiceId: z.string().min(1).max(60), text: z.string().min(1).max(400) });

/** Speaks a short sample in the chosen voice. Signed-in only, because each call costs voice credits. */
export async function POST(req: NextRequest) {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const limited = guardAiRoute(req, ws, "preview");
  if (limited) return limited;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Send a voice and some text (400 characters max)." }, { status: 400 });
  const el = getEleven();
  if (!el) return NextResponse.json({ error: "Voice previews aren't available yet. The voice service isn't connected." }, { status: 503 });
  try {
    const audio = await el.textToSpeech.convert(parsed.data.voiceId, { text: parsed.data.text, modelId: MODEL_ID, outputFormat: "mp3_44100_64" });
    return new Response(audio, { headers: { "content-type": "audio/mpeg", "cache-control": "private, no-store" } });
  } catch (e) {
    console.error("ElevenLabs preview failed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Couldn't play that voice. Try another." }, { status: 502 });
  }
}
