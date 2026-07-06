import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCredits, BUNDLES } from "@/lib/billing";

export const runtime = "nodejs";

// GET /api/credits
// Returns the signed-in user's call-credit balance and the purchasable bundles.
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    const credits = await getCredits(admin, user.id);
    return NextResponse.json({ credits, bundles: BUNDLES });
  } catch (err) {
    console.error("Credits read failed:", err);
    return NextResponse.json(
      { error: "Could not load your balance." },
      { status: 500 },
    );
  }
}
