"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AounMark } from "@/components/brand";
import { normalizePhone, isValidPhone } from "@/lib/calls";

export default function OnboardingPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());

  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("+971");
  const [location, setLocation] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pre-fill from the existing profile so this screen also works as an edit.
  // Always unlock the form, even if the profile fetch fails, so the user is
  // never stuck on a disabled screen.
  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase.auth.getUser();
        const m = (data.user?.user_metadata ?? {}) as {
          full_name?: string;
          whatsapp?: string;
          location?: string;
        };
        if (m.full_name) setName(m.full_name);
        if (m.whatsapp) setWhatsapp(m.whatsapp);
        if (m.location) setLocation(m.location);
      } catch {
        // Ignore; the form still works with defaults.
      } finally {
        setLoaded(true);
      }
    })();
  }, [supabase]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Please tell us your name.");
      return;
    }
    const wa = normalizePhone(whatsapp);
    if (!isValidPhone(wa)) {
      setError(
        "Enter your WhatsApp number in full international form, for example +971 50 123 4567.",
      );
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
    if (error) {
      setError(error.message);
      setSaving(false);
      return;
    }
    router.push("/app");
    router.refresh();
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-md flex-col justify-center px-5 py-10">
      <div className="animate-fade-up text-center">
        <AounMark size={56} className="mx-auto" />
        <h1 className="mt-6 text-3xl font-semibold tracking-tight text-cream">
          Welcome to Aoun
        </h1>
        <p className="mt-2.5 text-balance leading-relaxed text-muted">
          A few details so Aoun can introduce you on calls and send the results
          straight to your WhatsApp.
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className="card mt-8 animate-fade-up space-y-6 p-6"
        style={{ animationDelay: "80ms" }}
      >
        <div>
          <label htmlFor="name" className="field-label">
            What should we call you?
          </label>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Saif Al Mazrouei"
            className="field"
            autoComplete="name"
            disabled={!loaded}
          />
          <p className="mt-2 text-xs text-faint">
            Aoun says who it is calling for, using this name.
          </p>
        </div>

        <div>
          <label htmlFor="whatsapp" className="field-label">
            Your WhatsApp number
          </label>
          <input
            id="whatsapp"
            type="tel"
            inputMode="tel"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="+971 50 123 4567"
            className="field font-mono"
            autoComplete="tel"
            disabled={!loaded}
          />
          <p className="mt-2 text-xs text-faint">
            Where Aoun sends each call summary and a location pin.
          </p>
        </div>

        <div>
          <label htmlFor="location" className="field-label">
            Where are you based?{" "}
            <span className="font-normal text-faint">(optional)</span>
          </label>
          <input
            id="location"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Dubai Marina"
            className="field"
            autoComplete="off"
            disabled={!loaded}
          />
          <p className="mt-2 text-xs text-faint">
            Helps Aoun with nearby places and context.
          </p>
        </div>

        {error && (
          <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving || !loaded}
          className="btn-primary w-full disabled:opacity-60"
        >
          {saving ? "Saving..." : "Continue"}
        </button>
      </form>

      <p className="mt-4 text-center text-xs text-faint">
        Tip: message your Aoun WhatsApp business number once so it can reply to
        you.
      </p>
    </div>
  );
}
