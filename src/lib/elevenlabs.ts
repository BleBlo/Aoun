import { findLanguage, findVoice, DEFAULT_LANGUAGE_ID } from "@/lib/calls";

// Server-only helpers for placing an ElevenLabs Conversational AI outbound call.
// All secrets come from env vars and are read at call time.

const OUTBOUND_CALL_URL =
  "https://api.elevenlabs.io/v1/convai/twilio/outbound-call";

export function elevenLabsConfigured(): boolean {
  return Boolean(
    process.env.ELEVENLABS_API_KEY &&
      process.env.ELEVENLABS_AGENT_ID &&
      process.env.ELEVENLABS_AGENT_PHONE_NUMBER_ID,
  );
}

export type StartCallParams = {
  toNumber: string;
  objective: string;
  languageId: string;
  voiceId: string;
  userName?: string;
  context?: string;
};

// Places the call and returns the ElevenLabs conversation id, which we store as
// the call row's external_id so the post-call webhook can match it back.
export async function startOutboundCall(
  params: StartCallParams,
): Promise<{ conversationId: string }> {
  const apiKey = process.env.ELEVENLABS_API_KEY!;
  const agentId = process.env.ELEVENLABS_AGENT_ID!;
  const phoneNumberId = process.env.ELEVENLABS_AGENT_PHONE_NUMBER_ID!;

  const language = findLanguage(params.languageId);
  const voice = findVoice(params.voiceId);

  // Only override the agent's defaults when the caller actually changed them, so
  // the common default (Emirati Arabic, agent voice) works even if per-call
  // overrides are not enabled on the agent. Switching language or voice does
  // require enabling those overrides in the agent's settings.
  const defaultLanguageCode = findLanguage(DEFAULT_LANGUAGE_ID).languageCode;
  const override: {
    agent?: { language: string };
    tts?: { voice_id: string };
  } = {};
  // Only override the language when it differs from the agent's base language,
  // so every Arabic option runs on the agent default with no override needed.
  // Switching to a genuinely different language requires that language to be
  // added to the agent and the language override enabled in its settings.
  if (language.languageCode !== defaultLanguageCode) {
    override.agent = { language: language.languageCode };
  }
  // Voice override requires the voice to be on the agent and the voice override
  // enabled in its settings.
  if (voice.voiceId) {
    override.tts = { voice_id: voice.voiceId };
  }

  const initiation: {
    dynamic_variables: Record<string, string>;
    conversation_config_override?: typeof override;
  } = {
    // The agent prompt reads {{objective}}, {{user_name}}, {{context}}, and
    // {{language}} so the same prompt works in any chosen language.
    dynamic_variables: {
      objective: params.objective,
      user_name: params.userName?.trim() || "the person I am helping",
      context: params.context?.trim() || "No additional context was provided.",
      language: language.dialect,
    },
  };
  if (Object.keys(override).length > 0) {
    initiation.conversation_config_override = override;
  }

  const res = await fetch(OUTBOUND_CALL_URL, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      agent_id: agentId,
      agent_phone_number_id: phoneNumberId,
      to_number: params.toNumber,
      conversation_initiation_client_data: initiation,
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(
      `ElevenLabs outbound-call returned ${res.status}: ${detail.slice(0, 400)}`,
    );
  }

  const data = (await res.json().catch(() => ({}))) as {
    conversation_id?: string;
    conversationId?: string;
    callSid?: string;
  };
  const conversationId =
    data.conversation_id ?? data.conversationId ?? data.callSid ?? null;

  if (!conversationId) {
    throw new Error("ElevenLabs did not return a conversation id.");
  }

  return { conversationId };
}

// ---------------------------------------------------------------------------
// Reading a finished conversation
// ---------------------------------------------------------------------------

type DataCollectionEntry = { value?: unknown } | undefined;

export type ElevenLabsConversation = {
  status?: string;
  metadata?: { recording_url?: string } | null;
  analysis?: {
    call_successful?: string; // success | failure | unknown
    transcript_summary?: string;
    data_collection_results?: Record<string, DataCollectionEntry>;
  } | null;
};

// The structured result we write onto the call row.
export type ExtractedCallResult = {
  success: boolean | null;
  outcome: "completed" | "failed" | "follow_up";
  summary: string | null;
  result_details: string | null;
  confirmation_reference: string | null;
  follow_up_needed: string | null;
};

// Conversation states that mean the call is over and analysis is ready.
// ElevenLabs statuses are: initiated, in-progress, processing, done, failed.
// "processing" is intentionally non-terminal (call ended, analysis pending).
const TERMINAL_STATUSES = ["done", "failed"];

export function isTerminalConversation(status?: string): boolean {
  return status ? TERMINAL_STATUSES.includes(status) : false;
}

export async function fetchConversation(
  conversationId: string,
): Promise<ElevenLabsConversation | null> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return null;
  try {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/convai/conversations/${conversationId}`,
      { headers: { "xi-api-key": apiKey }, cache: "no-store" },
    );
    if (!res.ok) return null;
    return (await res.json()) as ElevenLabsConversation;
  } catch {
    return null;
  }
}

function normalizeOutcome(
  raw: string | null,
  success: boolean | null,
  status?: string,
): "completed" | "failed" | "follow_up" {
  const v = (raw ?? "").toLowerCase().replace(/[\s-]+/g, "_");
  if (v.includes("complete") || v === "success") return "completed";
  if (v.includes("follow")) return "follow_up";
  if (v.includes("fail")) return "failed";
  if (success === true) return "completed";
  if (success === false || status === "failed") return "failed";
  return "follow_up";
}

// Maps a finished conversation onto our result fields. Prefers the agent's
// Data Collection values when present, and falls back to the built-in
// call_successful and transcript_summary so it works even before Data
// Collection is configured.
export function extractCallResult(
  conv: ElevenLabsConversation,
): ExtractedCallResult {
  const analysis = conv.analysis ?? undefined;
  const dc = analysis?.data_collection_results ?? {};

  const dcVal = (key: string): string | null => {
    const raw = dc[key]?.value;
    if (raw == null) return null;
    const s = typeof raw === "string" ? raw : String(raw);
    return s.trim() === "" ? null : s;
  };

  const callSuccessful = analysis?.call_successful;

  let success: boolean | null = null;
  const rawSuccess = dc["success"]?.value;
  if (typeof rawSuccess === "boolean") {
    success = rawSuccess;
  } else if (typeof rawSuccess === "string" && rawSuccess.trim() !== "") {
    // Map only recognized tokens; leave anything ambiguous as null so it does
    // not get misclassified as an explicit failure.
    const token = rawSuccess.trim().toLowerCase();
    if (["true", "yes", "1", "success"].includes(token)) success = true;
    else if (["false", "no", "0", "failure"].includes(token)) success = false;
  } else if (callSuccessful) {
    success = callSuccessful === "success";
  }

  const rawOutcome =
    dcVal("outcome") ??
    (callSuccessful === "success"
      ? "completed"
      : callSuccessful === "failure"
        ? "failed"
        : null);

  return {
    success,
    outcome: normalizeOutcome(rawOutcome, success, conv.status),
    summary: dcVal("summary") ?? analysis?.transcript_summary ?? null,
    result_details: dcVal("result_details"),
    confirmation_reference: dcVal("confirmation_reference"),
    follow_up_needed: dcVal("follow_up_needed"),
  };
}
