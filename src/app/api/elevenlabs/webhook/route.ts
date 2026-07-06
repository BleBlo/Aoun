import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { extractCallResult, type ElevenLabsConversation } from "@/lib/elevenlabs";
import { finalizeCallResult } from "@/lib/finalize";

export const runtime = "nodejs";

// Verifies the ElevenLabs-Signature header (HMAC SHA256 over `${t}.${rawBody}`)
// against the webhook signing secret, with a freshness window on the timestamp.
function verifySignature(
  raw: string,
  header: string | null,
  secret: string,
): boolean {
  if (!header) return false;
  const parts: Record<string, string> = {};
  for (const seg of header.split(",")) {
    const idx = seg.indexOf("=");
    if (idx > 0) parts[seg.slice(0, idx).trim()] = seg.slice(idx + 1).trim();
  }
  const t = parts["t"];
  const v0 = parts["v0"];
  if (!t || !v0) return false;

  const ts = Number(t);
  if (!Number.isFinite(ts)) return false;
  // Reject anything older than 30 minutes to limit replay.
  if (Math.abs(Math.floor(Date.now() / 1000) - ts) > 1800) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${t}.${raw}`)
    .digest("hex");
  const given = Buffer.from(v0);
  const want = Buffer.from(expected);
  return given.length === want.length && crypto.timingSafeEqual(given, want);
}

// POST /api/elevenlabs/webhook
// ElevenLabs post-call webhook. Verifies the signature, then writes the
// structured result onto the matching call row. Responds 200 quickly and is
// idempotent (a repeated delivery just rewrites the same fields).
export async function POST(req: Request) {
  const raw = await req.text();
  const secret = process.env.ELEVENLABS_WEBHOOK_SECRET;
  const signature = req.headers.get("elevenlabs-signature");

  if (secret) {
    if (!verifySignature(raw, signature, secret)) {
      return new NextResponse("invalid signature", { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    // Fail closed: never accept unverified webhooks in production.
    console.error("ELEVENLABS_WEBHOOK_SECRET is not set; rejecting webhook.");
    return new NextResponse("webhook secret not configured", { status: 500 });
  } else {
    console.warn(
      "ELEVENLABS_WEBHOOK_SECRET is not set; processing without verification (development only).",
    );
  }

  let event: { type?: string; data?: unknown } | null = null;
  try {
    event = JSON.parse(raw) as { type?: string; data?: unknown };
  } catch {
    return new NextResponse("ok", { status: 200 });
  }

  if (event?.type !== "post_call_transcription") {
    return new NextResponse("ok", { status: 200 });
  }

  const conv = event.data as ElevenLabsConversation & {
    conversation_id?: string;
    metadata?: { recording_url?: string };
  };
  const conversationId = conv?.conversation_id;
  if (!conversationId) {
    return new NextResponse("ok", { status: 200 });
  }

  const admin = createAdminClient();
  const { data: row } = await admin
    .from("calls")
    .select("id")
    .eq("external_id", conversationId)
    .maybeSingle();

  // No matching call (e.g. an intake conversation) is a no-op success.
  if (row) {
    try {
      await finalizeCallResult(admin, row.id, {
        ...extractCallResult(conv),
        recording_url: conv.metadata?.recording_url ?? null,
      });
    } catch (err) {
      // Always 200 so ElevenLabs does not retry-storm; polling reconciles.
      console.error("Webhook failed to finalize call:", err);
    }
  }

  return new NextResponse("ok", { status: 200 });
}
