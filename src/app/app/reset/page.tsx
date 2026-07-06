"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AounMark } from "@/components/brand";

// Landing page for Supabase password-recovery links. The recovery link signs
// the user in via /auth/callback and sends them here to set a new password.
export default function ResetPasswordPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("The password needs at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setError(error.message);
      setSaving(false);
      return;
    }
    router.push("/app");
    router.refresh();
  };

  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm animate-fade-up">
        <div className="text-center">
          <AounMark size={48} className="mx-auto" />
          <h1 className="mt-6 text-2xl font-semibold tracking-tight text-cream">
            Set a new password
          </h1>
          <p className="mt-2 text-sm text-muted">
            You are signed in. Choose a new password to finish.
          </p>
        </div>

        <form onSubmit={onSubmit} className="card mt-7 space-y-5 p-6">
          <div>
            <label htmlFor="password" className="field-label">
              New password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="field"
            />
          </div>
          <div>
            <label htmlFor="confirm" className="field-label">
              Confirm password
            </label>
            <input
              id="confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="field"
            />
          </div>
          {error && (
            <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className="btn-primary w-full disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save and continue"}
          </button>
        </form>
      </div>
    </div>
  );
}
