import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

// Mints a short-lived signed URL so the browser can connect to the private
// ElevenLabs intake agent over a websocket (port 443, firewall friendly). The
// API key never leaves the server.
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  const apiKey = process.env.ELEVENLABS_API_KEY;
  const agentId = process.env.ELEVENLABS_INTAKE_AGENT_ID;
  if (!apiKey || !agentId) {
    return NextResponse.json(
      { error: "Voice setup is not configured yet." },
      { status: 503 },
    );
  }

  try {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${agentId}`,
      { headers: { "xi-api-key": apiKey }, cache: "no-store" },
    );
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return NextResponse.json(
        { error: `Could not start voice setup. ${detail.slice(0, 150)}` },
        { status: 502 },
      );
    }
    const data = (await res.json()) as { signed_url?: string };
    if (!data.signed_url) {
      return NextResponse.json(
        { error: "Voice service did not return a session." },
        { status: 502 },
      );
    }
    return NextResponse.json({ signedUrl: data.signed_url });
  } catch {
    return NextResponse.json(
      { error: "Could not reach the voice service." },
      { status: 502 },
    );
  }
}
