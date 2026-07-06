"use client";

import { useRef, useState } from "react";
import { ConversationProvider, useConversation } from "@elevenlabs/react";
import type { CallBrief } from "@/lib/calls";

type Line = { role: "user" | "assistant"; content: string };
type Phase = "idle" | "connecting" | "live" | "thinking" | "done";

export function VoiceIntake({ onBrief }: { onBrief: (brief: CallBrief) => void }) {
  return (
    <ConversationProvider>
      <VoiceIntakeInner onBrief={onBrief} />
    </ConversationProvider>
  );
}

function VoiceIntakeInner({ onBrief }: { onBrief: (brief: CallBrief) => void }) {
  const transcript = useRef<Line[]>([]);
  const startedRef = useRef(false);
  const finishedRef = useRef(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  // Turn the spoken conversation into a structured brief. Runs once per session,
  // whether the agent ends the call itself or the user taps Done.
  const buildBrief = async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase("thinking");

    const messages = transcript.current;
    if (messages.length === 0) {
      setPhase("idle");
      setError("I did not catch anything. Tap the mic and speak after the tone.");
      return;
    }
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
      });
      const data = (await res.json()) as {
        ready?: boolean;
        brief?: CallBrief | null;
        message?: string;
      };
      if (data.ready && data.brief) {
        onBrief(data.brief);
        setPhase("done");
      } else {
        setHint(
          data.message ??
            "I still need a few details. Tap the mic to add them, or use the chat.",
        );
        setPhase("idle");
      }
    } catch {
      setError("Could not process what you said. Please try again.");
      setPhase("idle");
    }
  };

  const conversation = useConversation({
    onConnect: () => setPhase("live"),
    onError: (message) =>
      setError(typeof message === "string" ? message : "Voice connection error."),
    onMessage: ({ message, source }) => {
      if (!message) return;
      const line: Line = {
        role: source === "user" ? "user" : "assistant",
        content: message,
      };
      transcript.current = [...transcript.current, line];
      setLines((l) => [...l.slice(-6), line]);
    },
    // Fires when the agent ends the call (its End Call tool) or the user stops.
    onDisconnect: () => {
      if (startedRef.current && !finishedRef.current) void buildBrief();
    },
  });

  const start = async () => {
    setError(null);
    setHint(null);
    setLines([]);
    transcript.current = [];
    finishedRef.current = false;
    setPhase("connecting");
    try {
      const res = await fetch("/api/intake/voice-token", { cache: "no-store" });
      if (!res.ok) {
        const d = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(d?.error ?? "Voice setup is not available.");
      }
      const { signedUrl } = (await res.json()) as { signedUrl: string };
      startedRef.current = true;
      conversation.startSession({ signedUrl, connectionType: "websocket" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start voice setup.");
      setPhase("idle");
    }
  };

  // Manual fallback if the agent has not ended the call on its own.
  const done = () => {
    try {
      conversation.endSession();
    } catch {
      // Already disconnected.
    }
    void buildBrief();
  };

  const speaking = conversation.isSpeaking;
  const canStart = phase === "idle" || phase === "done";

  return (
    <div className="card flex flex-col items-center p-6 text-center sm:p-8">
      <div className="relative flex h-32 w-32 items-center justify-center">
        {phase === "live" &&
          [0, 0.8, 1.6].map((delay) => (
            <span
              key={delay}
              className={`absolute inset-0 rounded-full border ${
                speaking ? "border-gold/40" : "border-jade/40"
              }`}
              style={{
                animation: "aoun-ring 2.4s ease-out infinite",
                animationDelay: `${delay}s`,
              }}
            />
          ))}
        <button
          type="button"
          onClick={canStart ? start : undefined}
          disabled={!canStart}
          className={`relative flex h-20 w-20 items-center justify-center rounded-full transition-colors ${
            phase === "done"
              ? "bg-jade/15 text-jade"
              : phase === "live" && speaking
                ? "bg-gold/15 text-gold"
                : "bg-jade/12 text-jade"
          }`}
          style={
            phase === "live"
              ? { animation: "aoun-breathe 2.4s ease-in-out infinite" }
              : undefined
          }
          aria-label={canStart ? "Start talking" : "Listening"}
        >
          {phase === "done" ? <CheckIcon /> : <MicIcon />}
        </button>
      </div>

      <p className="eyebrow mt-6">
        {phase === "idle" && "Voice setup"}
        {phase === "connecting" && "Connecting"}
        {phase === "live" && (speaking ? "Aoun is speaking" : "Listening")}
        {phase === "thinking" && "Putting it together"}
        {phase === "done" && "All set"}
      </p>
      <h2 className="mt-2 text-lg font-semibold text-cream">
        {phase === "idle" && "Talk it through"}
        {phase === "connecting" && "One moment..."}
        {phase === "live" && "Talking with Aoun"}
        {phase === "thinking" && "Reading your request..."}
        {phase === "done" && "Got everything"}
      </h2>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
        {phase === "idle" &&
          "Aoun will ask you a few questions, then set up the call. Tap the mic and speak naturally."}
        {phase === "connecting" && "Getting the voice ready."}
        {phase === "live" &&
          "Just answer Aoun's questions. It ends the call on its own once it has everything."}
        {phase === "thinking" && "Turning the conversation into a call brief."}
        {phase === "done" && "Review your call below, then place it."}
      </p>

      {phase === "live" && (
        <button
          type="button"
          onClick={done}
          className="btn-ghost mt-6 w-full max-w-xs"
        >
          Done now
        </button>
      )}

      {lines.length > 0 && phase === "live" && (
        <div className="mt-5 w-full space-y-1.5 text-left">
          {lines.map((l, i) => (
            <p
              key={i}
              dir="auto"
              className={`field-bilingual text-sm leading-relaxed ${
                l.role === "user" ? "text-cream" : "text-muted"
              }`}
            >
              <span className="text-faint">
                {l.role === "user" ? "You: " : "Aoun: "}
              </span>
              {l.content}
            </p>
          ))}
        </div>
      )}

      {hint && (
        <p className="mt-5 rounded-lg border border-followup/30 bg-followup/10 px-3 py-2 text-sm text-followup">
          {hint}
        </p>
      )}
      {error && (
        <p className="mt-5 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function MicIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5 11a7 7 0 0 0 14 0M12 18v3"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
