import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { CallUpdate } from "@/lib/database.types";

export const runtime = "nodejs";

// Dev-only helper to build and polish the result UI without placing a real,
// paid call. It inserts an in-progress call row, then lets you mark it complete
// with realistic sample fields for any of the three outcomes. Disabled outside
// development.

const SAMPLES: Record<string, CallUpdate> = {
  completed: {
    success: true,
    outcome: "completed",
    summary:
      "Booked a table for four tonight at 8:00 PM under your name, with outdoor seating by the water as requested.",
    result_details:
      "Table for 4, today at 8:00 PM, outdoor terrace section. They hold reservations for 15 minutes past the time.",
    confirmation_reference: "RSV-48217",
    follow_up_needed: "",
  },
  follow_up: {
    success: false,
    outcome: "follow_up",
    summary:
      "They can take the booking but the 8:00 PM slot is full. They offered 8:45 PM and asked you to confirm.",
    result_details:
      "Earliest table for four is 8:45 PM tonight. Outdoor seating is available at that time.",
    confirmation_reference: "",
    follow_up_needed:
      "Call back or reply to confirm the 8:45 PM table, or pick another night.",
  },
  failed: {
    success: false,
    outcome: "failed",
    summary:
      "No one picked up after several attempts and the line went to an automated message. The booking was not made.",
    result_details: "",
    confirmation_reference: "",
    follow_up_needed: "Try again later, or try a different number.",
  },
};

export async function POST(req: Request) {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PUBLIC_ALLOW_SIMULATE !== "1"
  ) {
    return NextResponse.json({ error: "Not available." }, { status: 403 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  const admin = createAdminClient();
  const body = (await req.json().catch(() => ({}))) as {
    action?: string;
    id?: string;
    variant?: string;
  };

  if (body.action === "start") {
    const { data, error } = await admin
      .from("calls")
      .insert({
        user_id: user.id,
        target_number: "+971501999047",
        objective:
          "Book a table for four tonight at 8pm and ask for outdoor seating",
        place_name: "Pierchic",
        place_address: "Al Qasr, Madinat Jumeirah, Dubai",
        place_lat: 25.1322,
        place_lng: 55.1853,
        status: "in-progress",
      })
      .select("id")
      .single();
    if (error || !data) {
      return NextResponse.json({ error: "Could not start." }, { status: 500 });
    }
    return NextResponse.json({ id: data.id });
  }

  if (body.action === "complete") {
    const fields = SAMPLES[body.variant ?? "completed"] ?? SAMPLES.completed;
    const { data, error } = await admin
      .from("calls")
      .update({ ...fields, status: "ended" })
      .eq("id", body.id ?? "")
      .eq("user_id", user.id)
      // Never overwrite a real call (one tied to an ElevenLabs conversation).
      .is("external_id", null)
      .select()
      .single();
    if (error || !data) {
      return NextResponse.json({ error: "Could not complete." }, { status: 500 });
    }
    return NextResponse.json({ call: data });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
