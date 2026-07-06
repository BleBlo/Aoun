// Shared call setup helpers: language and voice options, example prompts,
// phone validation, and the POST /api/calls request shape. Imported by both the
// New Call form (client) and the API route (server) so the rules stay in one
// place. Edit the option lists here to add languages or voices.

export type LanguageOption = {
  id: string; // our stable key, stored and sent to the API
  label: string; // shown in the picker
  languageCode: string; // ElevenLabs language code, e.g. "ar", "en"
  dialect: string; // human dialect descriptor passed to the agent prompt
  rtl: boolean; // whether the label and sample read right to left
};

// The agent defaults to Emirati Arabic, but the caller can pick any of these.
export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    id: "ar-ae",
    label: "Emirati Arabic",
    languageCode: "ar",
    dialect: "spoken Emirati Gulf Arabic (اللهجة الإماراتية)",
    rtl: false,
  },
  {
    id: "ar-gulf",
    label: "Gulf Arabic",
    languageCode: "ar",
    dialect: "Gulf Arabic",
    rtl: false,
  },
  {
    id: "ar-msa",
    label: "Standard Arabic",
    languageCode: "ar",
    dialect: "Modern Standard Arabic",
    rtl: false,
  },
  {
    id: "en",
    label: "English",
    languageCode: "en",
    dialect: "English",
    rtl: false,
  },
  {
    id: "hi",
    label: "Hindi",
    languageCode: "hi",
    dialect: "Hindi",
    rtl: false,
  },
  {
    id: "ur",
    label: "Urdu",
    languageCode: "ur",
    dialect: "Urdu",
    rtl: false,
  },
];

export const DEFAULT_LANGUAGE_ID = "ar-ae";

export type VoiceOption = {
  id: string; // our stable key
  label: string; // shown in the picker
  voiceId: string | null; // ElevenLabs voice id, or null to keep the agent voice
};

// Add entries here with real ElevenLabs voice ids to offer alternates. The
// default keeps whatever voice the agent is configured with.
export const VOICE_OPTIONS: VoiceOption[] = [
  { id: "default", label: "Agent default voice", voiceId: null },
];

export const DEFAULT_VOICE_ID = "default";

// Tappable starters for the objective field. The last one shows Arabic input.
export const EXAMPLE_PROMPTS: string[] = [
  "Book a table for four tonight at 8pm",
  "Ask if they have the iPhone 16 Pro in stock",
  "Cancel my appointment and get a confirmation number",
  "Reserve a room for this weekend and confirm the price",
  "اسأل إذا عندهم موعد متاح بكرة بعد الظهر",
];

// The JSON body the New Call form or chat sends to POST /api/calls.
export type CreateCallBody = {
  targetNumber: string;
  objective: string;
  languageId?: string;
  voiceId?: string;
  userName?: string;
  context?: string;
  placeName?: string;
  placeAddress?: string;
};

// The structured brief the chat intake assembles before placing a call.
export type CallBrief = {
  objective: string;
  targetNumber: string;
  userName: string;
  context: string;
  languageId: string;
  placeName?: string;
  placeAddress?: string;
};

// Keep only a leading plus and digits.
export function normalizePhone(input: string): string {
  return input.trim().replace(/[^\d+]/g, "");
}

// UAE numbers are +971 followed by 8 to 9 digits (landline or mobile).
export function isValidUaeNumber(e164: string): boolean {
  return /^\+971\d{8,9}$/.test(e164);
}

// Any international number in E.164 form (used for the user's WhatsApp number,
// which may be in any country).
export function isValidPhone(e164: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(e164);
}

export function findLanguage(id: string): LanguageOption {
  return (
    LANGUAGE_OPTIONS.find((l) => l.id === id) ??
    LANGUAGE_OPTIONS.find((l) => l.id === DEFAULT_LANGUAGE_ID)!
  );
}

export function findVoice(id: string): VoiceOption {
  return (
    VOICE_OPTIONS.find((v) => v.id === id) ??
    VOICE_OPTIONS.find((v) => v.id === DEFAULT_VOICE_ID)!
  );
}

// Detect Arabic characters so the objective field can switch direction.
export function containsArabic(text: string): boolean {
  return /[؀-ۿ]/.test(text);
}

// A single source of truth for a call's display status, including the
// not-yet-finished "pending" state. Used by the history list and badges.
export type CallStatusKind = "success" | "failed" | "followup" | "pending";

export function callStatusKind(call: {
  status?: string | null;
  outcome?: string | null;
  success?: boolean | null;
}): CallStatusKind {
  const ended = call.status === "ended" || Boolean(call.outcome);
  if (!ended) return "pending";
  if (call.outcome === "completed" || call.success === true) return "success";
  if (call.outcome === "follow_up") return "followup";
  return "failed";
}
