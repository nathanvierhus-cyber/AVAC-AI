import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/** Model for every AI call. One place to change it. */
export const LLM_MODEL = "claude-opus-5-5";

let client: Anthropic | null = null;

/** Returns null when no Anthropic credentials are configured, so callers can fall back to mock output. */
export function getLlm(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  client ??= new Anthropic();
  return client;
}
