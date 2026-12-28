import "server-only";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";

let client: ElevenLabsClient | null = null;

/** Null without ELEVENLABS_API_KEY; callers fall back to sample voices and text-only replies. */
export function getEleven(): ElevenLabsClient | null {
  if (!process.env.ELEVENLABS_API_KEY) return null;
  client ??= new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });
  return client;
}

export const MODEL_ID = "eleven_flash_v2_5";

export type VoiceOption = { id: string; name: string; description: string; previewUrl: string | null };

/** Shown when no ElevenLabs key is set so the picker still works. */
export const SAMPLE_VOICES: VoiceOption[] = [
  { id: "21m00Tcm4TlvDq8ikWAM", name: "Rachel", description: "Calm, clear, American", previewUrl: null },
  { id: "29vD33N1CtxCmqQRPOHJ", name: "Drew", description: "Warm, steady, American", previewUrl: null },
  { id: "EXAVITQu4vr4xnSDxMaL", name: "Sarah", description: "Soft, friendly, American", previewUrl: null },
  { id: "ErXwobaYiN019PkySvjV", name: "Antoni", description: "Well-rounded, relaxed", previewUrl: null },
];

/** Streams speech for `text` as MP3 chunks. */
export async function* speak(voiceId: string, text: string): AsyncGenerator<Uint8Array> {
  const el = getEleven();
  if (!el) return;
  const stream = await el.textToSpeech.convert(voiceId, { text, modelId: MODEL_ID, outputFormat: "mp3_44100_64" });
  const reader = stream.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) yield value;
  }
}
