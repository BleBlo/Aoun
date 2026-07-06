import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isValidUaeNumber,
  normalizePhone,
  findLanguage,
  findVoice,
  type CreateCallBody,
} from "@/lib/calls";
import { startOutboundCall, elevenLabsConfigured } from "@/lib/elevenlabs";
import { geocodePlace } from "@/lib/geocode";
import { debitOneCredit, refundOneCredit } from "@/lib/billing";

export const runtime = "nodejs";

// POST /api/calls
// Validates the request, places the ElevenLabs outbound call, stores the call
// row, and returns its id so the client can open the live call screen.
export async function POST(req: Request) {
  // 1. Require a signed-in user.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  }

  // 2. Parse and validate the body.
  let body: CreateCallBody;
  try {
    body = (await req.json()) as CreateCallBody;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const targetNumber = normalizePhone(body.targetNumber ?? "");
  if (!isValidUaeNumber(targetNumber)) {
    return NextResponse.json(
      { error: "Enter a valid UAE number, for example +971 50 123 4567." },
      { status: 400 },
    );
  }

  const objective = (body.objective ?? "").trim();
  if (objective.length < 5) {
    return NextResponse.json(
      { error: "Tell Aoun what to do on the call." },
      { status: 400 },
    );
  }

  const language = findLanguage(body.languageId ?? "");
  const voice = findVoice(body.voiceId ?? "");

  // 3. Make sure calling is actually configured before we try.
  if (!elevenLabsConfigured()) {
    return NextResponse.json(
      {
        error:
          "Calling is not configured yet. Add your ElevenLabs keys to .env.local.",
      },
      { status: 503 },
    );
  }

  const admin = createAdminClient();

  // 4a. Abuse guard: a per-user daily cap, since every call spends real money.
  //     Pending reservations count too (see 4b), which closes the window where
  //     parallel requests could all pass the check. Fails closed on error.
  const dailyCap = Number(process.env.AOUN_DAILY_CALL_CAP || 15);
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const { count: todayCount, error: capError } = await admin
    .from("calls")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .or("external_id.not.is.null,status.eq.pending")
    .gte("created_at", dayStart.toISOString());
  if (capError) {
    console.error("Daily-cap check failed:", capError);
    return NextResponse.json(
      { error: "Could not check today's usage. Please try again." },
      { status: 500 },
    );
  }
  if ((todayCount ?? 0) >= dailyCap) {
    return NextResponse.json(
      { error: "You have reached today's call limit. Try again tomorrow." },
      { status: 429 },
    );
  }

  // 4b. Reserve the call slot BEFORE any slow external work, so the cap sees
  //     this request immediately. The reservation is deleted on any failure.
  const { data: reserved, error: reserveError } = await admin
    .from("calls")
    .insert({
      user_id: user.id,
      target_number: targetNumber,
      objective,
      status: "pending",
    })
    .select("id")
    .single();
  if (reserveError || !reserved) {
    console.error("Failed to reserve call row:", reserveError);
    return NextResponse.json(
      { error: "Could not start the call. Please try again." },
      { status: 500 },
    );
  }
  const releaseReservation = async () => {
    await admin.from("calls").delete().eq("id", reserved.id);
  };

  // 4c. Billing: spend one credit up front; every failure path after this
  //     refunds it. Credits live in app_metadata (server-writable only).
  let charged = false;
  try {
    const remaining = await debitOneCredit(admin, user.id);
    if (remaining === null) {
      await releaseReservation();
      return NextResponse.json(
        {
          error:
            "You are out of call credits. Top up in Settings to keep calling.",
          code: "no_credits",
        },
        { status: 402 },
      );
    }
    charged = true;
  } catch (err) {
    console.error("Credit debit failed:", err);
    await releaseReservation();
    return NextResponse.json(
      { error: "Could not check your balance. Please try again." },
      { status: 500 },
    );
  }

  // 5. Optional: turn a place name into coordinates for the location pin. This
  //    is best effort and never blocks the call.
  const placeName = body.placeName?.trim() || null;
  let placeAddress = body.placeAddress?.trim() || null;
  let placeLat: number | null = null;
  let placeLng: number | null = null;
  if (placeName) {
    const geo = await geocodePlace(placeName, placeAddress);
    if (geo) {
      placeLat = geo.lat;
      placeLng = geo.lng;
      placeAddress = placeAddress ?? geo.formattedAddress;
    }
  }

  // 6. Place the call. If it never starts, the user pays nothing.
  let conversationId: string;
  try {
    const result = await startOutboundCall({
      toNumber: targetNumber,
      objective,
      languageId: language.id,
      voiceId: voice.id,
      userName: body.userName?.trim() || undefined,
      context: body.context?.trim() || undefined,
    });
    conversationId = result.conversationId;
  } catch (err) {
    console.error("ElevenLabs outbound-call failed:", err);
    if (charged) await refundOneCredit(admin, user.id);
    await releaseReservation();
    return NextResponse.json(
      { error: "Could not start the call. You were not charged." },
      { status: 502 },
    );
  }

  // 7. Activate the reserved row. Only an update remains after the call starts,
  //    so the webhook can always match the conversation.
  const { data: row, error } = await admin
    .from("calls")
    .update({
      place_name: placeName,
      place_address: placeAddress,
      place_lat: placeLat,
      place_lng: placeLng,
      status: "in-progress",
      external_id: conversationId,
    })
    .eq("id", reserved.id)
    .select("id")
    .single();

  if (error || !row) {
    // The call is live but we cannot track it: refund and leave a reconcilable
    // trail rather than a silent loss.
    console.error(
      `Failed to activate call row ${reserved.id} (user ${user.id}, conversation ${conversationId}):`,
      error,
    );
    if (charged) await refundOneCredit(admin, user.id);
    await admin
      .from("calls")
      .update({ status: "failed" })
      .eq("id", reserved.id);
    return NextResponse.json(
      {
        error:
          "The call may have started but could not be tracked. You were not charged.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({ id: row.id }, { status: 201 });
}
