import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/auth";
import { getEleven, SAMPLE_VOICES, type VoiceOption } from "@/lib/elevenlabs";

export async function GET() {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const el = getEleven();
  if (!el) return NextResponse.json({ voices: SAMPLE_VOICES, live: false });
  try {
    const res = await el.voices.search({ pageSize: 30 });
    const voices: VoiceOption[] = res.voices.map((v) => ({
      id: v.voiceId,
      name: v.name ?? "Voice",
      description: [v.labels?.accent, v.labels?.descriptive ?? v.labels?.description, v.labels?.gender].filter(Boolean).join(", ") || (v.description ?? ""),
      previewUrl: v.previewUrl ?? null,
    }));
    return NextResponse.json({ voices, live: true });
  } catch (e) {
    console.error("ElevenLabs voice list failed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ voices: SAMPLE_VOICES, live: false });
  }
}
