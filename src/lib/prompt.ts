import "server-only";

type Cfg = {
  systemPrompt: string;
  transferRules: string;
  transferPhone: string | null;
  schedulingEnabled: boolean;
  requiredLeadFields: string[];
};
type Item = { category: string; title: string; content: string };

const FIELD_LABEL: Record<string, string> = { NAME: "name", EMAIL: "email address", PHONE: "callback number", REASON: "reason for calling" };

/** The one prompt both the live phone assistant and the call simulator use, so they behave the same. */
export function buildSystemPrompt(businessName: string, cfg: Cfg, items: Item[]): string {
  const facts = items.length
    ? items.map((i) => `- [${i.category}] ${i.title}: ${i.content}`).join("\n")
    : "(No business facts have been added yet. Say you'll pass questions you can't answer to the team.)";
  const fields = cfg.requiredLeadFields.map((f) => FIELD_LABEL[f] ?? f.toLowerCase()).join(", ");
  return [
    cfg.systemPrompt.trim(),
    `You answer phone calls for ${businessName}. You are M.E., their virtual assistant.`,
    `Collect from every caller: ${fields}. Ask one question at a time. Keep replies to one or two short spoken sentences.`,
    cfg.schedulingEnabled ? "You can book appointments. Offer a time, then confirm the service, day and time." : "You cannot book appointments. Take a message instead.",
    `Hand the call to a person when: ${cfg.transferRules.trim()}`,
    `Only state facts from the list below. If something isn't there, don't guess: say you'll have the team follow up.\nBusiness facts:\n${facts}`,
  ].join("\n\n");
}
