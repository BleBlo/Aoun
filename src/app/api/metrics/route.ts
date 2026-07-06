import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// GET /api/metrics
// Founder dashboard numbers, computed live from the calls ledger. Gated to the
// admin emails in AOUN_ADMIN_EMAILS (comma separated). Simulated calls (no
// external_id) are excluded so traction numbers reflect real usage only.
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  const admins = (process.env.AOUN_ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (!user.email || !admins.includes(user.email.toLowerCase())) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("calls")
    .select("user_id, status, outcome, success, created_at, external_id")
    .not("external_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(5000);
  if (error) {
    console.error("Metrics query failed:", error);
    return NextResponse.json({ error: "Query failed." }, { status: 500 });
  }

  const rows = data ?? [];
  const now = Date.now();
  const DAY = 86_400_000;
  const within = (days: number) =>
    rows.filter(
      (r) => r.created_at && now - new Date(r.created_at).getTime() < days * DAY,
    );

  const ended = rows.filter((r) => r.status === "ended");
  const succeeded = ended.filter(
    (r) => r.outcome === "completed" || r.success === true,
  );
  const last7 = within(7);

  return NextResponse.json({
    generated_at: new Date(now).toISOString(),
    real_calls_total: rows.length,
    real_calls_last_7d: last7.length,
    real_calls_last_24h: within(1).length,
    distinct_users_total: new Set(rows.map((r) => r.user_id)).size,
    distinct_users_last_7d: new Set(last7.map((r) => r.user_id)).size,
    completed_calls: ended.length,
    success_rate:
      ended.length > 0
        ? Math.round((succeeded.length / ended.length) * 100) / 100
        : null,
    note: "Real calls only; simulator rows are excluded. Success rate is successes over ended calls.",
  });
}
