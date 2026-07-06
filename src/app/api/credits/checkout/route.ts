import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { findBundle, grantCredits } from "@/lib/billing";

export const runtime = "nodejs";

// POST /api/credits/checkout   Body: { bundleId }
//
// Payment gateway seam. When a provider is configured (Stripe, Telr, Ziina,
// Tabby all fit here), this returns a hosted-checkout redirect URL and credits
// are granted by the provider's signed webhook instead. Until then, sandbox
// mode grants instantly so the full purchase UX is testable end to end, and is
// clearly labeled as a sandbox in the response.
export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { bundleId?: string };
  const bundle = findBundle(body.bundleId ?? "");
  if (!bundle) {
    return NextResponse.json({ error: "Unknown bundle." }, { status: 400 });
  }

  const providerConfigured = Boolean(process.env.PAYMENT_PROVIDER_SECRET_KEY);
  if (providerConfigured) {
    // Placeholder for the hosted-checkout session call once keys exist.
    return NextResponse.json(
      { error: "Checkout provider integration pending." },
      { status: 501 },
    );
  }

  // Fail closed: the instant sandbox grant would mint unlimited free calls if
  // it ever ran on a public deployment. It requires an explicit opt-in there.
  const sandboxAllowed =
    process.env.NODE_ENV !== "production" ||
    process.env.AOUN_SANDBOX_CHECKOUT === "1";
  if (!sandboxAllowed) {
    return NextResponse.json(
      { error: "Payments are not enabled yet. Check back soon." },
      { status: 503 },
    );
  }

  try {
    const admin = createAdminClient();
    const credits = await grantCredits(admin, user.id, bundle.calls);
    return NextResponse.json({
      success: true,
      sandbox: true,
      credits,
      message: `Sandbox purchase: ${bundle.name} (+${bundle.calls} calls). Card payments arrive with the payment provider keys.`,
    });
  } catch (err) {
    console.error("Checkout failed:", err);
    return NextResponse.json(
      { error: "Could not complete the purchase." },
      { status: 500 },
    );
  }
}
