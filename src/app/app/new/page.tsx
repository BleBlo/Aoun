"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { AounMark } from "@/components/brand";

// The voice intake uses a browser-only SDK, so load it on the client only.
const VoiceIntake = dynamic(
  () => import("@/components/voice-intake").then((m) => m.VoiceIntake),
  { ssr: false },
);
import {
  DEFAULT_LANGUAGE_ID,
  DEFAULT_VOICE_ID,
  isValidUaeNumber,
  findLanguage,
  type CallBrief,
  type CreateCallBody,
} from "@/lib/calls";

// Dev tools (simulate a call) show in local dev, or when explicitly allowed on
// a hosted build via NEXT_PUBLIC_ALLOW_SIMULATE=1 (handy for teammates).
const isDev =
  process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_ALLOW_SIMULATE === "1";

type ChatMessage = { role: "user" | "assistant"; content: string };

const GREETING =
  "Hi, I'm Aoun. What would you like me to handle on a call? Tell me the task and the number to call, and I'll take it from there.";

export default function NewCallChatPage() {
  const router = useRouter();

  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: GREETING },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [brief, setBrief] = useState<CallBrief | null>(null);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"chat" | "talk">("chat");

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, brief]);

  const grow = () => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  };

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;

    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setInput("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    setBrief(null);
    setError(null);
    setSending(true);

    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = (await res.json()) as {
        message?: string;
        ready?: boolean;
        brief?: CallBrief | null;
        needsKey?: boolean;
      };
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: data.message ?? "Could you tell me a bit more?",
        },
      ]);
      if (data.ready && data.brief) setBrief(data.brief);
    } catch {
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: "Sorry, I had trouble just then. Could you say that again?",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const placeCall = async () => {
    if (!brief) return;
    setError(null);
    if (!isValidUaeNumber(brief.targetNumber)) {
      setError(
        "That number does not look like a UAE number. Tell me the correct +971 number.",
      );
      setBrief(null);
      return;
    }
    setPlacing(true);
    try {
      const body: CreateCallBody = {
        targetNumber: brief.targetNumber,
        objective: brief.objective,
        userName: brief.userName || undefined,
        context: brief.context || undefined,
        languageId: brief.languageId || DEFAULT_LANGUAGE_ID,
        voiceId: DEFAULT_VOICE_ID,
        placeName: brief.placeName || undefined,
        placeAddress: brief.placeAddress || undefined,
      };
      const res = await fetch("/api/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(d?.error ?? "Could not start the call.");
      }
      const d = (await res.json()) as { id: string };
      router.refresh(); // update the header credits chip after the debit
      router.push(`/app/call/${d.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the call.");
      setPlacing(false);
    }
  };

  const simulateStart = async () => {
    const res = await fetch("/api/dev/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start" }),
    });
    const data = (await res.json()) as { id?: string };
    if (data.id) router.push(`/app/call/${data.id}`);
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-2xl flex-col px-4">
      <div className="flex items-center justify-between pt-5">
        <Link
          href="/app"
          className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-cream"
        >
          <span aria-hidden="true">&larr;</span> Back
        </Link>
        <Link
          href="/app/new/form"
          className="text-sm font-medium text-muted transition-colors hover:text-cream"
        >
          Use the quick form
        </Link>
      </div>

      <div className="mt-4 flex self-center gap-1 rounded-full border border-line bg-ink-soft p-1">
        {(["chat", "talk"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              setError(null);
            }}
            className={`rounded-full px-5 py-1.5 text-sm font-medium transition-colors ${
              mode === m
                ? "bg-jade text-[#042018]"
                : "text-muted hover:text-cream"
            }`}
          >
            {m === "chat" ? "Chat" : "Talk"}
          </button>
        ))}
      </div>

      {mode === "talk" && (
        <div className="flex-1 space-y-4 py-6">
          <VoiceIntake
            onBrief={(b) => {
              setError(null);
              setBrief(b);
            }}
          />
          {brief && (
            <BriefCard
              brief={brief}
              placing={placing}
              onConfirm={placeCall}
              onAdjust={() => setBrief(null)}
            />
          )}
          {error && (
            <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2.5 text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      )}

      <div className={`flex-1 space-y-4 py-6 ${mode === "talk" ? "hidden" : ""}`}>
        {messages.map((m, i) =>
          m.role === "assistant" ? (
            <div key={i} className="flex items-start gap-2.5">
              <AounMark size={26} className="mt-0.5 shrink-0" />
              <div
                dir="auto"
                className="field-bilingual max-w-[80%] rounded-2xl rounded-tl-sm border border-line bg-surface px-4 py-2.5 leading-relaxed text-cream"
              >
                {m.content}
              </div>
            </div>
          ) : (
            <div key={i} className="flex justify-end">
              <div
                dir="auto"
                className="field-bilingual max-w-[80%] rounded-2xl rounded-tr-sm bg-jade/15 px-4 py-2.5 leading-relaxed text-cream"
              >
                {m.content}
              </div>
            </div>
          ),
        )}

        {sending && (
          <div className="flex items-center gap-2.5 text-faint">
            <AounMark size={26} className="shrink-0 opacity-70" />
            <span className="flex gap-1">
              <Dot /> <Dot delay={0.15} /> <Dot delay={0.3} />
            </span>
          </div>
        )}

        {brief && (
          <BriefCard
            brief={brief}
            placing={placing}
            onConfirm={placeCall}
            onAdjust={() => setBrief(null)}
          />
        )}

        {error && (
          <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2.5 text-sm text-danger">
            {error}
            {error.toLowerCase().includes("credit") && (
              <Link
                href="/app/settings"
                className="mt-1.5 block font-semibold text-jade transition-opacity hover:opacity-80"
              >
                Top up in Settings &rarr;
              </Link>
            )}
          </div>
        )}

        <div ref={endRef} />
      </div>

      <div
        className={`sticky bottom-0 bg-ink/95 pt-2 ${
          mode === "talk" ? "hidden" : ""
        }`}
        style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="flex items-end gap-2"
        >
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              grow();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            dir="auto"
            rows={1}
            placeholder="Message Aoun..."
            className="field field-bilingual max-h-32 flex-1 resize-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="btn-primary shrink-0 px-4 py-3 disabled:opacity-50"
            aria-label="Send"
          >
            <SendIcon />
          </button>
        </form>
        {isDev && (
          <button
            type="button"
            onClick={simulateStart}
            className="mt-2 text-xs font-medium text-faint transition-colors hover:text-jade"
          >
            Dev: simulate a call
          </button>
        )}
      </div>
    </div>
  );
}

function BriefCard({
  brief,
  placing,
  onConfirm,
  onAdjust,
}: {
  brief: CallBrief;
  placing: boolean;
  onConfirm: () => void;
  onAdjust: () => void;
}) {
  const language = findLanguage(brief.languageId);
  return (
    <div className="card animate-fade-up p-5">
      <p className="eyebrow">Ready to call</p>
      <dl className="mt-3 space-y-2.5 text-sm">
        <Row label="Objective">
          <span dir="auto" className="field-bilingual">
            {brief.objective}
          </span>
        </Row>
        <Row label="Number">
          <span className="font-mono">{brief.targetNumber}</span>
        </Row>
        {brief.userName && <Row label="For">{brief.userName}</Row>}
        {brief.context && (
          <Row label="Context">
            <span dir="auto" className="field-bilingual">
              {brief.context}
            </span>
          </Row>
        )}
        {brief.placeName && <Row label="Place">{brief.placeName}</Row>}
        <Row label="Language">{language.label}</Row>
      </dl>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={onConfirm}
          disabled={placing}
          className="btn-primary flex-1 disabled:opacity-60"
        >
          {placing ? "Starting the call..." : "Place the call"}
        </button>
        <button
          type="button"
          onClick={onAdjust}
          disabled={placing}
          className="btn-ghost flex-1"
        >
          Make a change
        </button>
      </div>
    </div>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="text-right text-cream">{children}</dd>
    </div>
  );
}

function Dot({ delay = 0 }: { delay?: number }) {
  return (
    <span
      className="inline-block h-1.5 w-1.5 rounded-full bg-faint"
      style={{ animation: "aoun-breathe 1.2s ease-in-out infinite", animationDelay: `${delay}s` }}
    />
  );
}

function SendIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 12h13M13 6l6 6-6 6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
