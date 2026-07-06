"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { AounMark } from "@/components/brand";

type Mode = "signin" | "signup";

// Resolve where to go after auth, keeping it to same-origin paths only.
// Protocol-relative values like //evil.com would hard-navigate off-site.
function getNext() {
  if (typeof window === "undefined") return "/app";
  const next = new URLSearchParams(window.location.search).get("next");
  return next &&
    next.startsWith("/") &&
    !next.startsWith("//") &&
    !next.includes("\\")
    ? next
    : "/app";
}

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Surface errors handed back by /auth/callback (expired reset links, failed
  // OAuth exchanges) instead of landing on a silent, unexplained login form.
  useEffect(() => {
    const err = new URLSearchParams(window.location.search).get("error");
    if (err === "reset_expired") {
      setError(
        "That reset link is invalid or has expired. Enter your email and tap Forgot password to get a new one.",
      );
    } else if (err === "oauth") {
      setError("Sign-in could not be completed. Please try again.");
    }
  }, []);

  const handleGoogle = async () => {
    setError(null);
    setInfo(null);
    setGoogleLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          getNext(),
        )}`,
      },
    });
    if (error) {
      setError(
        error.message.includes("provider is not enabled")
          ? "Google sign in is not enabled yet. Enable the Google provider in Supabase."
          : error.message,
      );
      setGoogleLoading(false);
    }
    // On success the browser redirects to Google, so no further action here.
  };

  const handleForgotPassword = async () => {
    if (sendingReset) return;
    setError(null);
    setInfo(null);
    if (!email.trim()) {
      setError("Enter your email above first, then tap Forgot password.");
      return;
    }
    setSendingReset(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        "/app/reset",
      )}`,
    });
    setSendingReset(false);
    if (error) {
      setError(error.message);
      return;
    }
    setInfo("Check your email for a password reset link.");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }
      router.push(getNext());
      router.refresh();
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    if (data.session) {
      router.push(getNext());
      router.refresh();
      return;
    }
    // Email confirmation is on for this project.
    setInfo("Account created. Check your email to confirm, then sign in.");
    setMode("signin");
    setLoading(false);
  };

  const busy = loading || googleLoading || sendingReset;

  return (
    <main className="flex min-h-dvh flex-col">
      <header
        className="aoun-wide"
        style={{ paddingTop: "calc(1.75rem + env(safe-area-inset-top))" }}
      >
        <Link href="/" className="inline-flex">
          <AounMark size={40} />
        </Link>
      </header>

      <div className="flex flex-1 items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-cream">
              {mode === "signin" ? "Welcome back" : "Create your account"}
            </h1>
            <p className="mt-2 text-sm text-muted">
              {mode === "signin"
                ? "Sign in to set up a call."
                : "Start placing calls in seconds."}
            </p>
          </div>

          <div className="card mt-7 p-6">
            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy}
              className="btn-ghost w-full disabled:opacity-60"
            >
              <GoogleIcon />
              {googleLoading ? "Connecting..." : "Continue with Google"}
            </button>

            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-line" />
              <span className="text-xs text-faint">or</span>
              <span className="h-px flex-1 bg-line" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="email" className="field-label">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="field"
                />
              </div>
              <div>
                <div className="flex items-baseline justify-between">
                  <label htmlFor="password" className="field-label">
                    Password
                  </label>
                  {mode === "signin" && (
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      disabled={busy || sendingReset}
                      className="mb-2 text-xs font-medium text-jade transition-opacity hover:opacity-80 disabled:opacity-50"
                    >
                      {sendingReset ? "Sending..." : "Forgot password?"}
                    </button>
                  )}
                </div>
                <input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="field"
                />
              </div>

              {error && (
                <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
                  {error}
                </p>
              )}
              {info && (
                <p className="rounded-lg border border-jade/30 bg-jade/10 px-3 py-2 text-sm text-jade">
                  {info}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="btn-primary w-full disabled:opacity-60"
              >
                {loading
                  ? "Please wait..."
                  : mode === "signin"
                    ? "Sign in"
                    : "Create account"}
              </button>
            </form>
          </div>

          <p className="mt-4 text-center text-xs leading-relaxed text-faint">
            By continuing you agree to our{" "}
            <Link href="/terms" className="underline transition-colors hover:text-muted">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="underline transition-colors hover:text-muted">
              Privacy Policy
            </Link>
            .
          </p>

          <p className="mt-4 text-center text-sm text-muted">
            {mode === "signin" ? "New to Aoun?" : "Already have an account?"}{" "}
            <button
              type="button"
              onClick={() => {
                setMode(mode === "signin" ? "signup" : "signin");
                setError(null);
                setInfo(null);
              }}
              className="font-medium text-jade transition-opacity hover:opacity-80"
            >
              {mode === "signin" ? "Create one" : "Sign in"}
            </button>
          </p>
        </div>
      </div>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.34A9 9 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.94H.96a9 9 0 0 0 0 8.12l3.01-2.34z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.94l3.01 2.34C4.68 5.16 6.66 3.58 9 3.58z"
      />
    </svg>
  );
}
