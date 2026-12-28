export const DEFAULT_VOICE = { id: "21m00Tcm4TlvDq8ikWAM", name: "Rachel" };

export const DEFAULT_HOURS = {
  mon: { open: "09:00", close: "17:00" },
  tue: { open: "09:00", close: "17:00" },
  wed: { open: "09:00", close: "17:00" },
  thu: { open: "09:00", close: "17:00" },
  fri: { open: "09:00", close: "17:00" },
  sat: null,
  sun: null,
};

export function defaultGreeting(businessName: string): string {
  return `Thank you for calling ${businessName}, you're speaking with M.E., our virtual assistant. How can I help you today?`;
}

export const DEFAULT_TRANSFER_RULES =
  "the caller asks for a person, describes an emergency, is upset, or asks something you can't answer from the business facts.";

export const DEFAULT_SYSTEM_PROMPT =
  "You are warm, brief and professional. You sound like a helpful front-desk person, not a script.";
