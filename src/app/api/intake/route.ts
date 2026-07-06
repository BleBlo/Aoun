import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  normalizePhone,
  isValidUaeNumber,
  findLanguage,
  DEFAULT_LANGUAGE_ID,
  type CallBrief,
} from "@/lib/calls";

export const runtime = "nodejs";

type ChatMessage = { role: "user" | "assistant"; content: string };

type IntakeResult = {
  message: string;
  ready: boolean;
  brief?: CallBrief | null;
  needsKey?: boolean;
};

const SYSTEM_PROMPT = `You are Aoun's setup assistant. You chat briefly with a user to prepare a phone call that a separate AI voice agent will place on their behalf in the UAE. You never place the call yourself, and you never answer the call's question yourself.

Collect only these fields:
- objective: what the voice agent should accomplish or find out ON the call, in clear language. Example: "Ask Night Phones if they have the iPhone 17 Pro, and get the available colors and the price."
- targetNumber: the UAE number to call, starting with +971, then 8 to 9 digits.
- userName: the user's name, so the agent can introduce itself on their behalf.
- context: optional extra details, preferences, constraints, timing, or fallback instructions. Use "" if none.
- placeName and placeAddress: optional, only if the user wants a location pin. Use "" if not.
- languageId: one of ar-ae (Emirati Arabic, the default), ar-gulf, ar-msa, en, hi, ur. Use ar-ae unless the user asks for another language.

CRITICAL RULES:
- The objective usually asks to FIND OUT something, such as a price, availability, or a color. That information is exactly what the CALL will discover. NEVER ask the user for it. If the task is to ask a shop for the price, do not ask the user for the price.
- Never ask for anything you already have. If the user's message already gives the task, a valid number, and their name, you are done: set ready to true right away.
- Required fields are objective, a valid targetNumber, and the user's name. Optional fields are context, place, and language.
- If the user has not given their name yet, ask for it before you finish. Do not set ready to true without the name. Ask one short question at a time for a missing required field, and do not pester about optional fields.
- Exception: if the user explicitly tells you to go ahead or just call now, proceed with whatever you have, as long as you have the objective and a valid number.
- Always reply in the SAME language as the user's latest message. Keep messages short and warm.

Respond with ONLY a JSON object, no text outside it, in exactly this shape:
{"message": string, "ready": boolean, "brief": {"objective": string, "targetNumber": string, "userName": string, "context": string, "languageId": string, "placeName": string, "placeAddress": string} | null}
When ready is false, set brief to null. When ready is true, fill brief fully, use "" for any unknown optional field, and make "message" a short confirmation such as "Great, here is what I will do."`;

export async function POST(req: Request) {
  // Require a signed-in user.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  }

  // The user's saved profile acts as a small persistent memory the chat reads,
  // so it never re-asks the name and can use their location for context.
  const meta = (user.user_metadata ?? {}) as {
    full_name?: string;
    location?: string;
    memory?: string;
  };
  const knownName = (meta.full_name ?? "").trim();
  const knownLocation = (meta.location ?? "").trim();
  const memory = (meta.memory ?? "").trim();
  const profileBlock = [
    knownName
      ? `The user's name is ${knownName}. Use this for userName and do not ask for their name.`
      : "",
    knownLocation
      ? `The user is based in ${knownLocation}. Use this for context when relevant.`
      : "",
    memory ? `Notes about the user from past calls: ${memory}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const { messages } = (await req.json().catch(() => ({}))) as {
    messages?: ChatMessage[];
  };
  const convo = Array.isArray(messages) ? messages : [];

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    const result: IntakeResult = {
      needsKey: true,
      ready: false,
      message:
        "The smart chat needs an LLM key. Add OPENAI_API_KEY to .env.local, or use the quick form for now.",
    };
    return NextResponse.json(result);
  }

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o",
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: profileBlock
              ? `${SYSTEM_PROMPT}\n\nWHAT YOU ALREADY KNOW ABOUT THE USER:\n${profileBlock}`
              : SYSTEM_PROMPT,
          },
          ...convo.map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("OpenAI intake error:", res.status, detail.slice(0, 300));
      return NextResponse.json({
        ready: false,
        message:
          "Sorry, I had trouble just then. Could you tell me that once more?",
      } satisfies IntakeResult);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw) as IntakeResult;

    let ready = Boolean(parsed.ready);
    let brief = parsed.brief ?? null;
    let message = parsed.message ?? "Could you tell me a bit more?";

    // Never trust the model to mark itself ready without a real UAE number.
    if (ready && brief) {
      const phone = normalizePhone(brief.targetNumber ?? "");
      if (!isValidUaeNumber(phone)) {
        ready = false;
        brief = null;
        message =
          "What UAE number should I call? It starts with +971, for example +971 50 123 4567.";
      } else {
        brief = {
          ...brief,
          targetNumber: phone,
          languageId: findLanguage(brief.languageId ?? DEFAULT_LANGUAGE_ID).id,
          userName: brief.userName?.trim() || knownName,
          context: brief.context ?? "",
        };
      }
    }

    return NextResponse.json({
      message,
      ready,
      brief,
    } satisfies IntakeResult);
  } catch (err) {
    console.error("Intake failed:", err);
    return NextResponse.json({
      ready: false,
      message: "Sorry, something went wrong. Could you say that again?",
    } satisfies IntakeResult);
  }
}
