"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  EXAMPLE_PROMPTS,
  DEFAULT_LANGUAGE_ID,
  DEFAULT_VOICE_ID,
  normalizePhone,
  isValidUaeNumber,
  containsArabic,
  type CreateCallBody,
} from "@/lib/calls";

export default function NewCallFormPage() {
  const router = useRouter();

  const [targetNumber, setTargetNumber] = useState("+971");
  const [objective, setObjective] = useState("");
  const [userName, setUserName] = useState("");
  const [placeName, setPlaceName] = useState("");
  const [placeAddress, setPlaceAddress] = useState("");
  const [showAddress, setShowAddress] = useState(false);
  // Calls run in Emirati Arabic by default and switch to English if the other
  // person prefers it, so there is no language or voice picker here.

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const objectiveIsArabic = useMemo(
    () => containsArabic(objective),
    [objective],
  );

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const phone = normalizePhone(targetNumber);
    if (!isValidUaeNumber(phone)) {
      setError("Enter a valid UAE number, for example +971 50 123 4567.");
      return;
    }
    if (objective.trim().length < 5) {
      setError("Tell Aoun what to do on the call.");
      return;
    }

    const body: CreateCallBody = {
      targetNumber: phone,
      objective: objective.trim(),
      userName: userName.trim() || undefined,
      languageId: DEFAULT_LANGUAGE_ID,
      voiceId: DEFAULT_VOICE_ID,
      placeName: placeName.trim() || undefined,
      placeAddress: placeAddress.trim() || undefined,
    };

    setLoading(true);
    try {
      const res = await fetch("/api/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(
          data?.error ?? "Could not start the call. Please try again.",
        );
      }
      const data = (await res.json()) as { id: string };
      router.refresh(); // update the header credits chip after the debit
      router.push(`/app/call/${data.id}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not start the call. Please try again.",
      );
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-5 py-8 sm:px-6 sm:py-12">
      <Link
        href="/app/new"
        className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-cream"
      >
        <span aria-hidden="true">&larr;</span> Back to the guided chat
      </Link>

      <div className="mt-5">
        <h1 className="text-2xl font-semibold tracking-tight text-cream">
          Quick form
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          Set up a call directly, without the chat.
        </p>
      </div>

      <form onSubmit={onSubmit} className="card mt-6 space-y-7 p-5 sm:p-7">
        {/* Target number */}
        <div>
          <label htmlFor="number" className="field-label">
            Number to call
          </label>
          <input
            id="number"
            type="tel"
            inputMode="tel"
            value={targetNumber}
            onChange={(e) => setTargetNumber(e.target.value)}
            placeholder="+971 50 123 4567"
            className="field font-mono"
            autoComplete="off"
          />
          <p className="mt-2 text-xs text-faint">
            UAE numbers only, in full international form starting with +971.
          </p>
        </div>

        {/* Your name */}
        <div>
          <label htmlFor="name" className="field-label">
            Your name{" "}
            <span className="font-normal text-faint">(for the intro)</span>
          </label>
          <input
            id="name"
            type="text"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            placeholder="So the agent can say who it is calling for"
            className="field"
            autoComplete="off"
          />
        </div>

        {/* Objective */}
        <div>
          <label htmlFor="objective" className="field-label">
            What should Aoun do?
          </label>
          <textarea
            id="objective"
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            dir={objectiveIsArabic ? "rtl" : "auto"}
            rows={4}
            placeholder="Describe the task in your own words. For example, book a table for four tonight at 8pm and confirm it."
            className="field field-bilingual resize-none leading-relaxed"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {EXAMPLE_PROMPTS.map((prompt) => {
              const isArabic = containsArabic(prompt);
              return (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => setObjective(prompt)}
                  dir={isArabic ? "rtl" : "ltr"}
                  className={`chip ${isArabic ? "font-arabic" : ""}`}
                >
                  {prompt}
                </button>
              );
            })}
          </div>
        </div>

        {/* Place (optional) */}
        <div>
          <label htmlFor="place" className="field-label">
            Place <span className="font-normal text-faint">(optional)</span>
          </label>
          <input
            id="place"
            type="text"
            value={placeName}
            onChange={(e) => setPlaceName(e.target.value)}
            placeholder="Name of the place, for a location pin"
            className="field"
            autoComplete="off"
          />
          {showAddress ? (
            <input
              type="text"
              value={placeAddress}
              onChange={(e) => setPlaceAddress(e.target.value)}
              placeholder="Address (helps place the pin accurately)"
              className="field mt-2.5"
              autoComplete="off"
            />
          ) : (
            <button
              type="button"
              onClick={() => setShowAddress(true)}
              className="mt-2 text-xs font-medium text-jade transition-opacity hover:opacity-80"
            >
              + Add an address
            </button>
          )}
          <p className="mt-2 text-xs text-faint">
            If set, Aoun sends you a WhatsApp location pin after the call.
          </p>
        </div>

        {error && (
          <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2.5 text-sm text-danger">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full disabled:opacity-60"
        >
          {loading ? "Starting the call..." : "Place the call"}
        </button>
      </form>
    </div>
  );
}
