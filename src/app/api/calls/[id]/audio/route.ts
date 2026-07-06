import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// GET /api/calls/[id]/audio
// Streams the recording of the user's own call from ElevenLabs. The API key
// stays server-side; ownership is enforced before anything is fetched.
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: call } = await admin
    .from("calls")
    .select("external_id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!call?.external_id) {
    return NextResponse.json({ error: "No recording." }, { status: 404 });
  }

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Not configured." }, { status: 503 });
  }

  try {
    const upstream = await fetch(
      `https://api.elevenlabs.io/v1/convai/conversations/${call.external_id}/audio`,
      { headers: { "xi-api-key": apiKey }, cache: "no-store" },
    );
    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        { error: "Recording not available yet." },
        { status: 404 },
      );
    }
    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": upstream.headers.get("Content-Type") ?? "audio/mpeg",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    console.error("Audio proxy failed:", err);
    return NextResponse.json({ error: "Could not load audio." }, { status: 502 });
  }
}
