import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/database.types";

export const runtime = "nodejs";

type IncomingSubscription = {
  endpoint?: string;
  keys?: { p256dh?: string; auth?: string };
};

// POST /api/push/subscribe   Body: { subscription }
// Stores this browser's push subscription, replacing any older row for the
// same endpoint so re-subscribes never duplicate.
export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    subscription?: IncomingSubscription;
  };
  const sub = body.subscription;
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) {
    return NextResponse.json({ error: "Invalid subscription." }, { status: 400 });
  }

  const admin = createAdminClient();
  // Replace any existing row for this endpoint ACROSS ALL USERS: a push
  // endpoint identifies the browser profile, not the account, so leaving a
  // previous user's row alive would deliver their call results to whoever
  // uses this device now. Possession of the endpoint is proof of control.
  await admin
    .from("push_subscriptions")
    .delete()
    .contains("subscription", { endpoint: sub.endpoint });

  const { error } = await admin.from("push_subscriptions").insert({
    user_id: user.id,
    subscription: sub as unknown as Json,
  });
  if (error) {
    console.error("Push subscribe failed:", error);
    return NextResponse.json(
      { error: "Could not save the subscription." },
      { status: 500 },
    );
  }
  return NextResponse.json({ ok: true });
}

// DELETE /api/push/subscribe   Body: { endpoint }
export async function DELETE(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (!body.endpoint) {
    return NextResponse.json({ error: "Missing endpoint." }, { status: 400 });
  }

  const admin = createAdminClient();
  await admin
    .from("push_subscriptions")
    .delete()
    .eq("user_id", user.id)
    .contains("subscription", { endpoint: body.endpoint });
  return NextResponse.json({ ok: true });
}
