"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { PushToggle } from "@/components/push-toggle";
import { normalizePhone, isValidPhone } from "@/lib/calls";
import type { Bundle } from "@/lib/billing";

export default function SettingsPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());

  // Profile
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [location, setLocation] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Billing
  const [credits, setCredits] = useState<number | null>(null);
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [buying, setBuying] = useState<string | null>(null);
  const [buyNote, setBuyNote] = useState<{ text: string; ok: boolean } | null>(
    null,
  );

  const loadBilling = async () => {
    setBillingError(null);
    try {
      const res = await fetch("/api/credits", { cache: "no-store" });
      const d = (await res.json().catch(() => null)) as {
        credits?: number;
        bundles?: Bundle[];
        error?: string;
      } | null;
      if (!res.ok || typeof d?.credits !== "number") {
        setBillingError(d?.error ?? "Could not load your balance.");
        return;
      }
      setCredits(d.credits);
      setBundles(d.bundles ?? []);
    } catch {
      setBillingError("Could not load your balance.");
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase.auth.getUser();
        const m = (data.user?.user_metadata ?? {}) as {
          full_name?: string;
          whatsapp?: string;
          location?: string;
        };
        setName(m.full_name ?? "");
        setWhatsapp(m.whatsapp ?? "+971");
        setLocation(m.location ?? "");
      } catch {
        // Form still works with defaults.
      } finally {
        setLoaded(true);
      }
      await loadBilling();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    if (name.trim().length < 2) {
      setError("Please enter your name.");
      return;
    }
    const wa = normalizePhone(whatsapp);
    if (!isValidPhone(wa)) {
      setError("Enter your WhatsApp number in full international form.");
      return;
    }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({
      data: {
        full_name: name.trim(),
        whatsapp: wa,
        location: location.trim(),
        onboarded: true,
      },
    });
    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    setSaved(true);
    router.refresh();
  };

  const buy = async (bundleId: string) => {
    setBuyNote(null);
    setBuying(bundleId);
    try {
      const res = await fetch("/api/credits/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bundleId }),
      });
      const d = (await res.json()) as {
        success?: boolean;
        credits?: number;
        message?: string;
        error?: string;
      };
      if (!res.ok || !d.success) {
        setBuyNote({
          text: d.error ?? "Could not complete the purchase.",
          ok: false,
        });
        return;
      }
      if (typeof d.credits === "number") setCredits(d.credits);
      setBuyNote({ text: d.message ?? "Purchase complete.", ok: true });
      router.refresh();
    } catch {
      setBuyNote({ text: "Could not complete the purchase.", ok: false });
    } finally {
      setBuying(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-5 py-8 sm:px-6 sm:py-12">
      <Link
        href="/app"
        className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-cream"
      >
        <span aria-hidden="true">&larr;</span> Back
      </Link>

      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-cream">
        Settings
      </h1>

      {/* Balance + top up */}
      <section className="card mt-6 p-5 sm:p-7" aria-labelledby="billing-h">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 id="billing-h" className="eyebrow">
              Call credits
            </h2>
            <p className="mt-2 text-4xl font-semibold tracking-tight text-cream">
              {credits === null ? "–" : credits}
              <span className="ml-2 text-base font-normal text-muted">
                {credits === 1 ? "call left" : "calls left"}
              </span>
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {bundles.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => buy(b.id)}
              disabled={buying !== null}
              className="rounded-xl border border-line bg-ink-soft p-4 text-left transition-colors hover:border-jade-deep disabled:opacity-60"
            >
              <p className="font-semibold text-cream">{b.name}</p>
              <p className="mt-1 text-sm text-muted">{b.calls} calls</p>
              <p className="mt-2 text-lg font-semibold text-jade">
                AED {b.priceAed}
              </p>
              <p className="mt-1 text-xs text-faint">
                {buying === b.id ? "Processing..." : b.tagline}
              </p>
            </button>
          ))}
        </div>
        {billingError && (
          <div className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {billingError}
            <button
              type="button"
              onClick={loadBilling}
              className="ml-2 font-semibold underline transition-opacity hover:opacity-80"
            >
              Retry
            </button>
          </div>
        )}
        {buyNote && (
          <p
            className={`mt-4 rounded-lg border px-3 py-2 text-sm ${
              buyNote.ok
                ? "border-jade/30 bg-jade/10 text-jade"
                : "border-danger/30 bg-danger/10 text-danger"
            }`}
          >
            {buyNote.text}
          </p>
        )}
      </section>

      {/* Notifications */}
      <section className="card mt-4 p-5 sm:p-7" aria-labelledby="notif-h">
        <h2 id="notif-h" className="eyebrow">
          Notifications
        </h2>
        <div className="mt-4">
          <PushToggle />
        </div>
      </section>

      {/* Profile */}
      <section className="card mt-4 p-5 sm:p-7" aria-labelledby="profile-h">
        <h2 id="profile-h" className="eyebrow">
          Profile
        </h2>
        <form onSubmit={saveProfile} className="mt-4 space-y-5">
          <div>
            <label htmlFor="name" className="field-label">
              Your name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="field"
              autoComplete="name"
              disabled={!loaded}
            />
          </div>
          <div>
            <label htmlFor="whatsapp" className="field-label">
              WhatsApp number
            </label>
            <input
              id="whatsapp"
              type="tel"
              inputMode="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="field font-mono"
              autoComplete="tel"
              disabled={!loaded}
            />
            <p className="mt-2 text-xs text-faint">
              Where call summaries and location pins are sent.
            </p>
          </div>
          <div>
            <label htmlFor="location" className="field-label">
              Where you are based{" "}
              <span className="font-normal text-faint">(optional)</span>
            </label>
            <input
              id="location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="field"
              autoComplete="off"
              disabled={!loaded}
            />
          </div>
          {error && (
            <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}
          {saved && (
            <p className="rounded-lg border border-jade/30 bg-jade/10 px-3 py-2 text-sm text-jade">
              Saved.
            </p>
          )}
          <button
            type="submit"
            disabled={saving || !loaded}
            className="btn-primary w-full disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save changes"}
          </button>
        </form>

        <Link
          href="/app/reset"
          className="mt-5 inline-block text-sm font-medium text-jade transition-opacity hover:opacity-80"
        >
          Change password &rarr;
        </Link>
      </section>

      {/* Legal */}
      <p className="mt-6 text-center text-xs text-faint">
        <Link href="/terms" className="transition-colors hover:text-muted">
          Terms of Service
        </Link>
        {"   ·   "}
        <Link href="/privacy" className="transition-colors hover:text-muted">
          Privacy Policy
        </Link>
      </p>
    </div>
  );
}
