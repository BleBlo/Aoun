import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { callStatusKind, type CallStatusKind } from "@/lib/calls";
import { AounMark } from "@/components/brand";
import type { Call } from "@/lib/database.types";

const BADGE: Record<CallStatusKind, { label: string; cls: string }> = {
  success: { label: "Success", cls: "badge-success" },
  followup: { label: "Follow-up", cls: "badge-followup" },
  failed: { label: "Not completed", cls: "badge-danger" },
  pending: { label: "In progress", cls: "border-line text-muted" },
};

function relativeTime(iso: string | null): string {
  if (!iso) return "";
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  // Deterministic, unambiguous format rather than the server's default locale.
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dubai",
  });
}

export default async function HistoryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("calls")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    console.error("History query failed:", error);
  }
  const calls = (data ?? []) as Call[];

  return (
    <div className="aoun-shell py-8 sm:py-12">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight text-cream">
          History
        </h1>
        <Link
          href="/app/new"
          className="text-sm font-medium text-jade transition-opacity hover:opacity-80"
        >
          New call
        </Link>
      </div>

      {error ? (
        <div className="card mt-8 p-6 text-center">
          <p className="text-sm font-medium text-danger">
            Could not load your history.
          </p>
          <p className="mt-1.5 text-sm text-muted">
            Please refresh the page in a moment.
          </p>
        </div>
      ) : calls.length === 0 ? (
        <div className="card mt-8 flex flex-col items-center p-10 text-center">
          <AounMark size={48} className="opacity-90" />
          <h2 className="mt-5 text-lg font-semibold text-cream">No calls yet</h2>
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
            Your past calls and their results will show up here.
          </p>
          <Link href="/app/new" className="btn-primary mt-6">
            Start your first call
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {calls.map((call) => {
            const badge = BADGE[callStatusKind(call)];
            return (
              <li key={call.id}>
                <Link
                  href={`/app/call/${call.id}`}
                  className="card block p-4 transition-transform hover:-translate-y-0.5 sm:p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className={`badge ${badge.cls}`}>{badge.label}</span>
                    <span className="text-xs text-faint">
                      {relativeTime(call.created_at)}
                    </span>
                  </div>
                  <p
                    dir="auto"
                    className="field-bilingual mt-3 line-clamp-2 font-medium leading-snug text-cream"
                  >
                    {call.summary || call.objective}
                  </p>
                  {call.summary && (
                    <p
                      dir="auto"
                      className="field-bilingual mt-1 line-clamp-1 text-sm text-muted"
                    >
                      {call.objective}
                    </p>
                  )}
                  <p className="mt-2 font-mono text-xs text-faint">
                    {call.target_number}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
