"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { Call } from "@/lib/database.types";

// Dev tools (simulate a result) show in local dev, or when explicitly allowed
// on a hosted build via NEXT_PUBLIC_ALLOW_SIMULATE=1 (handy for teammates).
const isDev =
  process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_ALLOW_SIMULATE === "1";

type Outcome = "completed" | "follow_up" | "failed";

function resolveOutcome(call: Call): Outcome {
  if (call.outcome === "completed" || call.success === true) return "completed";
  if (call.outcome === "follow_up") return "follow_up";
  return "failed";
}

const OUTCOME_META: Record<
  Outcome,
  { badge: string; badgeClass: string; title: string; ringClass: string }
> = {
  completed: {
    badge: "Success",
    badgeClass: "badge-success",
    title: "Call completed",
    ringClass: "bg-jade/12 text-jade",
  },
  follow_up: {
    badge: "Follow-up needed",
    badgeClass: "badge-followup",
    title: "Needs your follow-up",
    ringClass: "bg-followup/12 text-followup",
  },
  failed: {
    badge: "Not completed",
    badgeClass: "badge-danger",
    title: "Could not complete",
    ringClass: "bg-danger/12 text-danger",
  },
};

export function LiveCall({ initialCall }: { initialCall: Call }) {
  const [call, setCall] = useState<Call>(initialCall);
  const [supabase] = useState(() => createClient());
  const [convStatus, setConvStatus] = useState<string | null>(null);

  const ended = call.status === "ended" || Boolean(call.outcome);
  // The call has left the line but the result is still being analysed.
  const processing =
    !ended &&
    convStatus !== null &&
    convStatus !== "in-progress" &&
    convStatus !== "initiated";

  // Live updates: subscribe to this row. The webhook fills the fields on end.
  useEffect(() => {
    const channel = supabase
      .channel(`call-${call.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "calls",
          filter: `id=eq.${call.id}`,
        },
        (payload) => setCall(payload.new as Call),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, call.id]);

  // Reliable fallback: poll until the call ends, in case Realtime is not set up
  // or the webhook is not configured. Polls quickly for snappy detection.
  useEffect(() => {
    if (ended) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/calls/${call.id}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          call?: Call;
          conversationStatus?: string | null;
        };
        if (data.call) setCall(data.call);
        if (data.conversationStatus !== undefined) {
          setConvStatus(data.conversationStatus ?? null);
        }
      } catch {
        // Network blip; the next tick retries.
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [ended, call.id]);

  const [refreshing, setRefreshing] = useState(false);
  const refreshResult = async () => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/calls/${call.id}?refresh=1`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { call?: Call };
        if (data.call) setCall(data.call);
      }
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-xl px-5 py-10 sm:py-14">
      {ended ? (
        <Result
          call={call}
          onRefresh={refreshResult}
          refreshing={refreshing}
        />
      ) : (
        <Calling
          call={call}
          onSimulate={setCall}
          processing={processing}
          onRefresh={refreshResult}
          refreshing={refreshing}
        />
      )}
    </div>
  );
}

function Calling({
  call,
  onSimulate,
  processing,
  onRefresh,
  refreshing,
}: {
  call: Call;
  onSimulate: (call: Call) => void;
  processing: boolean;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const [elapsed, setElapsed] = useState(0);
  const [simBusy, setSimBusy] = useState(false);

  useEffect(() => {
    const start = call.created_at
      ? new Date(call.created_at).getTime()
      : Date.now();
    const tick = () =>
      setElapsed(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    tick();
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, [call.created_at]);

  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");

  const simulate = async (variant: Outcome) => {
    setSimBusy(true);
    try {
      const res = await fetch("/api/dev/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "complete", id: call.id, variant }),
      });
      const data = (await res.json()) as { call?: Call };
      if (data.call) onSimulate(data.call);
    } finally {
      setSimBusy(false);
    }
  };

  return (
    <div className="flex min-h-[58vh] flex-col items-center justify-center text-center">
      <div className="relative flex h-44 w-44 items-center justify-center">
        {!processing &&
          [0, 0.8, 1.6].map((delay) => (
            <span
              key={delay}
              className="absolute inset-0 rounded-full border border-jade/40"
              style={{
                animation: "aoun-ring 2.4s ease-out infinite",
                animationDelay: `${delay}s`,
              }}
            />
          ))}
        <span
          className="relative flex h-24 w-24 items-center justify-center rounded-full bg-jade/12 text-jade"
          style={{ animation: "aoun-breathe 2.4s ease-in-out infinite" }}
        >
          <PhoneIcon size={34} />
        </span>
      </div>

      <p className="eyebrow mt-10">{processing ? "Call ended" : "On the call"}</p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-cream">
        {processing ? "Wrapping up" : "Aoun is calling"}
      </h1>
      <p className="mt-1.5 font-mono text-sm text-muted">{call.target_number}</p>

      <p
        dir="auto"
        className="field-bilingual mt-6 max-w-md text-balance leading-relaxed text-muted"
      >
        &ldquo;{call.objective}&rdquo;
      </p>

      {processing ? (
        <div className="mt-6 inline-flex items-center gap-1.5">
          <Dot /> <Dot delay={0.15} /> <Dot delay={0.3} />
        </div>
      ) : (
        <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-line bg-ink-soft px-3 py-1.5">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-jade" />
          <span className="font-mono text-sm text-cream">
            {mm}:{ss}
          </span>
        </div>
      )}

      <p className="mt-8 max-w-xs text-xs leading-relaxed text-faint">
        {processing
          ? "The call finished. Preparing your result, this only takes a few seconds."
          : elapsed > 240
            ? "This is taking longer than usual. You can wait here or leave; we will notify you when it finishes."
            : "This can take a minute or two. You can leave this screen and we will notify you when the result is in."}
      </p>

      {processing && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="mt-4 text-xs font-medium text-jade transition-opacity hover:opacity-80 disabled:opacity-50"
        >
          {refreshing ? "Refreshing..." : "Taking a while? Refresh the result"}
        </button>
      )}

      {isDev && !call.external_id && (
        <div className="mt-10 w-full max-w-sm rounded-xl border border-dashed border-line p-4">
          <p className="text-xs font-semibold text-faint">
            Dev: simulate a result
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={simBusy}
              onClick={() => simulate("completed")}
              className="rounded-lg border border-line py-2 text-xs font-medium text-cream transition-colors hover:border-jade-deep disabled:opacity-50"
            >
              Success
            </button>
            <button
              type="button"
              disabled={simBusy}
              onClick={() => simulate("follow_up")}
              className="rounded-lg border border-line py-2 text-xs font-medium text-cream transition-colors hover:border-followup disabled:opacity-50"
            >
              Follow-up
            </button>
            <button
              type="button"
              disabled={simBusy}
              onClick={() => simulate("failed")}
              className="rounded-lg border border-line py-2 text-xs font-medium text-cream transition-colors hover:border-danger disabled:opacity-50"
            >
              Failed
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Result({
  call,
  onRefresh,
  refreshing,
}: {
  call: Call;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const outcome = resolveOutcome(call);
  const meta = OUTCOME_META[outcome];

  const mapsUrl =
    call.place_lat != null && call.place_lng != null
      ? `https://www.google.com/maps/search/?api=1&query=${call.place_lat},${call.place_lng}`
      : null;

  return (
    <div>
      <div className="flex flex-col items-center text-center">
        <div
          className={`flex h-20 w-20 animate-pop items-center justify-center rounded-full ${meta.ringClass}`}
        >
          {outcome === "completed" && <CheckIcon />}
          {outcome === "follow_up" && <ClockIcon />}
          {outcome === "failed" && <XIcon />}
        </div>
        <span
          className="mt-5 animate-fade-up"
          style={{ animationDelay: "120ms" }}
        >
          <span className={`badge ${meta.badgeClass}`}>{meta.badge}</span>
        </span>
        <h1
          className="mt-4 animate-fade-up text-2xl font-semibold tracking-tight text-cream"
          style={{ animationDelay: "180ms" }}
        >
          {meta.title}
        </h1>
        {call.summary && (
          <p
            dir="auto"
            className="field-bilingual mt-3 max-w-md animate-fade-up text-balance leading-relaxed text-muted"
            style={{ animationDelay: "240ms" }}
          >
            {call.summary}
          </p>
        )}
      </div>

      <div className="mt-9 space-y-3">
        {call.result_details && (
          <ResultCard label="Details" delay={300}>
            <p dir="auto" className="field-bilingual leading-relaxed text-cream">
              {call.result_details}
            </p>
          </ResultCard>
        )}

        {call.confirmation_reference && (
          <ConfirmationCard reference={call.confirmation_reference} delay={360} />
        )}

        {call.follow_up_needed && (
          <div
            className="animate-fade-up rounded-xl border border-followup/30 bg-followup/10 p-4"
            style={{ animationDelay: "420ms" }}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-followup">
              What to do next
            </p>
            <p
              dir="auto"
              className="field-bilingual mt-1.5 leading-relaxed text-cream"
            >
              {call.follow_up_needed}
            </p>
          </div>
        )}

        {call.place_name && (
          <ResultCard label="Location" delay={480}>
            <p className="font-medium text-cream">{call.place_name}</p>
            {call.place_address && (
              <p className="mt-0.5 text-sm text-muted">{call.place_address}</p>
            )}
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-jade transition-opacity hover:opacity-80"
              >
                <MapPinIcon /> Open in Maps
              </a>
            )}
          </ResultCard>
        )}

        {call.external_id && (
          <ResultCard label="Recording" delay={510}>
            <audio
              controls
              preload="none"
              src={`/api/calls/${call.id}/audio`}
              className="w-full"
            >
              Your browser cannot play this recording.
            </audio>
            <p className="mt-2 text-xs text-faint">
              The full call, as it happened.
            </p>
          </ResultCard>
        )}

        <ResultCard label="Call details" delay={540}>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Number</dt>
              <dd className="font-mono text-cream">{call.target_number}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="shrink-0 text-muted">Objective</dt>
              <dd dir="auto" className="field-bilingual text-right text-cream">
                {call.objective}
              </dd>
            </div>
          </dl>
        </ResultCard>
      </div>

      <div
        className="mt-8 flex animate-fade-up flex-col gap-3 sm:flex-row"
        style={{ animationDelay: "600ms" }}
      >
        <Link href="/app/new" className="btn-primary flex-1">
          New call
        </Link>
        <Link href="/app/history" className="btn-ghost flex-1">
          View history
        </Link>
      </div>

      {call.external_id && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="text-xs font-medium text-faint transition-colors hover:text-jade disabled:opacity-50"
          >
            {refreshing ? "Re-pulling..." : "Re-pull result from the call"}
          </button>
        </div>
      )}
    </div>
  );
}

function ResultCard({
  label,
  delay,
  children,
}: {
  label: string;
  delay: number;
  children: React.ReactNode;
}) {
  return (
    <div
      className="card animate-fade-up p-4 sm:p-5"
      style={{ animationDelay: `${delay}ms` }}
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-faint">
        {label}
      </p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function ConfirmationCard({
  reference,
  delay,
}: {
  reference: string;
  delay: number;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard not available; the reference is still visible to copy by hand.
    }
  };
  return (
    <div
      className="animate-fade-up rounded-xl border border-jade/30 bg-jade/8 p-4 sm:p-5"
      style={{ animationDelay: `${delay}ms` }}
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-jade">
        Confirmation reference
      </p>
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="font-mono text-lg font-semibold text-cream">
          {reference}
        </span>
        <button
          type="button"
          onClick={copy}
          className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-jade-deep hover:text-cream"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

function Dot({ delay = 0 }: { delay?: number }) {
  return (
    <span
      className="inline-block h-2 w-2 rounded-full bg-jade"
      style={{
        animation: "aoun-breathe 1.1s ease-in-out infinite",
        animationDelay: `${delay}s`,
      }}
    />
  );
}

function PhoneIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.5 3h3l1.5 4-2 1.5a11 11 0 0 0 5 5L15.5 11l4 1.5v3a2 2 0 0 1-2.2 2A16 16 0 0 1 4.5 5.2 2 2 0 0 1 6.5 3Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m5 13 4 4 10-10"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12 7.5V12l3 2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m7 7 10 10M17 7 7 17"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MapPinIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="10" r="2.4" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
