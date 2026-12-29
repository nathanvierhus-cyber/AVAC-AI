import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireWorkspace } from "@/lib/auth";
import { guardAiRoute } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";
import { getEleven, speak } from "@/lib/elevenlabs";
import { getLlm, LLM_MODEL } from "@/lib/llm";
import { buildSystemPrompt } from "@/lib/prompt";

const INTENTS = ["greeting", "book_appointment", "pricing_question", "hours_question", "general_question", "request_human", "goodbye"] as const;
type Intent = (typeof INTENTS)[number];

const bodySchema = z.object({
  text: z.string().min(1).max(500),
  history: z.array(z.object({ role: z.enum(["ai", "caller"]), text: z.string().max(1000) })).max(20).default([]),
});

const INTENT_LABEL: Record<Intent, string> = {
  greeting: "Greeting",
  book_appointment: "Book Appointment",
  pricing_question: "Pricing Question",
  hours_question: "Hours Question",
  general_question: "General Question",
  request_human: "Request Human",
  goodbye: "Goodbye",
};

const SCHEMA = {
  type: "object",
  properties: { intent: { type: "string", enum: [...INTENTS] }, reply: { type: "string" } },
  required: ["intent", "reply"],
  additionalProperties: false,
};

/** Without an Anthropic key, answer from simple rules so the simulator still demos. */
function mockTurn(text: string, greeting: string): { intent: Intent; reply: string } {
  const t = text.toLowerCase();
  if (/\b(human|person|operator|manager|someone)\b/.test(t)) return { intent: "request_human", reply: "Of course. I'll connect you with someone on the team right now." };
  if (/\b(book|appointment|schedule|reserve|available|availability)\b/.test(t)) return { intent: "book_appointment", reply: "I can help with that. What day works best for you, and can I get your name?" };
  if (/\b(price|cost|how much|fee|rate)\b/.test(t)) return { intent: "pricing_question", reply: "I'll make sure you get exact pricing. Can I take your name and number so the team can follow up?" };
  if (/\b(hours|open|close|when)\b/.test(t)) return { intent: "hours_question", reply: "We're open weekdays during business hours. Would you like to book a time?" };
  if (/\b(bye|thanks|thank you)\b/.test(t)) return { intent: "goodbye", reply: "You're welcome. Have a great day." };
  if (/^(hi|hello|hey)\b/.test(t)) return { intent: "greeting", reply: greeting };
  return { intent: "general_question", reply: "Happy to help. Can you tell me a bit more about what you need?" };
}

const NEXT_STEPS: Partial<Record<Intent, string[]>> = {
  book_appointment: ["Checking Availability...", "Triggering SMS Follow-up"],
  request_human: ["Transferring Call..."],
};

/**
 * One turn of a practice call, streamed as newline-delimited JSON:
 * brain events first, then the reply text, then audio chunks (base64 MP3) when a voice key is set.
 */
export async function POST(req: NextRequest) {
  const { ws, response } = await requireWorkspace();
  if (!ws) return response;
  const limited = guardAiRoute(req, ws, "simulate");
  if (limited) return limited;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Say something first (500 characters max)." }, { status: 400 });
  const { text, history } = parsed.data;

  const cfg = ws.agentConfig;
  const items = await getDb().knowledgeItem.findMany({ where: { agentConfigId: cfg.id, enabled: true }, orderBy: { createdAt: "asc" } });
  const system = buildSystemPrompt(ws.name, cfg, items);
  const llm = getLlm();
  const enc = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      try {
        send({ type: "brain", label: "Listening..." });
        let turn: { intent: Intent; reply: string };
        let mock = false;
        if (llm) {
          try {
            const res = await llm.messages.create({
              model: LLM_MODEL,
              max_tokens: 1200,
              system: `${system}\n\nReturn the caller's intent and your spoken reply.`,
              output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
              messages: [
                ...history.map((h) => ({ role: h.role === "ai" ? ("assistant" as const) : ("user" as const), content: h.text })),
                { role: "user" as const, content: text },
              ],
            });
            const block = res.content.find((b) => b.type === "text");
            const out = block && block.type === "text" && res.stop_reason !== "refusal" && res.stop_reason !== "max_tokens" ? z.object({ intent: z.enum(INTENTS), reply: z.string().min(1).max(600) }).safeParse(JSON.parse(block.text)) : null;
            if (!out?.success) throw new Error("unusable model output");
            turn = out.data;
          } catch (e) {
            console.error("Simulator model call failed:", e instanceof Error ? e.message : e);
            turn = mockTurn(text, cfg.greeting);
            mock = true;
          }
        } else {
          turn = mockTurn(text, cfg.greeting);
          mock = true;
        }
        send({ type: "brain", label: `Intent Detected: ${INTENT_LABEL[turn.intent]}` });
        for (const step of NEXT_STEPS[turn.intent] ?? []) send({ type: "brain", label: step });
        send({ type: "reply", text: turn.reply, mock, intent: turn.intent });

        if (getEleven()) {
          try {
            for await (const chunk of speak(cfg.voiceId, turn.reply)) send({ type: "audio", b64: Buffer.from(chunk).toString("base64") });
          } catch (e) {
            console.error("Simulator TTS failed:", e instanceof Error ? e.message : e);
            send({ type: "notice", text: "Couldn't generate the voice. Showing text only." });
          }
        }
        send({ type: "done" });
      } catch (e) {
        console.error("Simulator failed:", e instanceof Error ? e.message : e);
        send({ type: "error", text: "Something went wrong. Try again." });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
