import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  fetchConversation,
  isTerminalConversation,
  extractCallResult,
} from "@/lib/elevenlabs";
import { finalizeCallResult } from "@/lib/finalize";

export const runtime = "nodejs";

// GET /api/calls/[id]
// Returns a single call owned by the signed-in user. Used as a reliable polling
// fallback for the live screen in case Realtime is not delivering. Reads with
// the service role but filters by user_id, so ownership is still enforced.
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const refresh = new URL(req.url).searchParams.get("refresh") === "1";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: call, error } = await admin
    .from("calls")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (error || !call) {
    return NextResponse.json({ error: "Call not found." }, { status: 404 });
  }

  // Detect completion: if the call is still running and we have an ElevenLabs
  // conversation id, check whether it has finished and, if so, write the result.
  // This makes calls resolve locally without needing the post-call webhook.
  // With ?refresh=1 we re-pull even if the row already looks finished, to
  // recover the true result on demand.
  let conversationStatus: string | null = null;
  if (call.external_id && (refresh || (call.status !== "ended" && !call.outcome))) {
    const conv = await fetchConversation(call.external_id);
    conversationStatus = conv?.status ?? null;
    if (conv && isTerminalConversation(conv.status)) {
      const fields = {
        ...extractCallResult(conv),
        recording_url: conv.metadata?.recording_url ?? null,
      };
      const alreadyEnded = call.status === "ended" || Boolean(call.outcome);

      if (refresh && alreadyEnded) {
        // Manual re-pull on a finalized call: overwrite the result fields
        // without re-sending the WhatsApp notification.
        const { data: fresh, error: updateError } = await admin
          .from("calls")
          .update({ ...fields, status: "ended" })
          .eq("id", call.id)
          .eq("user_id", user.id)
          .select("*")
          .maybeSingle();
        if (updateError) console.error("Refresh overwrite failed:", updateError);
        if (fresh) return NextResponse.json({ call: fresh, conversationStatus });
      } else {
        // First finalize (idempotent) sends the WhatsApp summary + pin once,
        // even when triggered by an early refresh.
        await finalizeCallResult(admin, call.id, fields);
        const { data: fresh } = await admin
          .from("calls")
          .select("*")
          .eq("id", call.id)
          .eq("user_id", user.id)
          .maybeSingle();
        if (fresh) return NextResponse.json({ call: fresh, conversationStatus });
      }
    }
  }

  return NextResponse.json({ call, conversationStatus });
}

