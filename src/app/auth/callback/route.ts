import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Handles the redirect back from an OAuth provider (Google), from email
// confirmation links, and from password-recovery links. Exchanges the one-time
// code for a session, then sends the user where they were originally headed.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/app";
  // Same-origin paths only: reject protocol-relative (//) and backslash tricks.
  const next =
    nextParam.startsWith("/") &&
    !nextParam.startsWith("//") &&
    !nextParam.includes("\\")
      ? nextParam
      : "/app";
  const isRecovery = next === "/app/reset";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // Failed or expired link. Recovery links get a specific, actionable message
  // on the login screen instead of a silent dead end.
  const reason = isRecovery ? "reset_expired" : "oauth";
  return NextResponse.redirect(`${origin}/login?error=${reason}`);
}
