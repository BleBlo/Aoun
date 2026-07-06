import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function AppHome() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Prefer the name from onboarding; fall back to the email local part.
  const meta = user?.user_metadata as { full_name?: string } | undefined;
  const name =
    meta?.full_name?.trim().split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "there";

  return (
    <div className="aoun-wide py-10 sm:py-16">
      <p className="eyebrow animate-fade-up">Welcome</p>
      <h1
        className="mt-3 animate-fade-up text-3xl font-semibold tracking-tight text-cream sm:text-4xl"
        style={{ animationDelay: "60ms" }}
      >
        Hey {name}.
      </h1>
      <p
        className="mt-2 max-w-xl animate-fade-up text-muted sm:text-lg"
        style={{ animationDelay: "120ms" }}
      >
        What would you like Aoun to handle on a call?
      </p>

      <div
        className="mt-9 grid animate-fade-up gap-4 sm:mt-12 sm:grid-cols-2"
        style={{ animationDelay: "180ms" }}
      >
        <Link
          href="/app/new"
          className="card group relative overflow-hidden p-6 transition-transform hover:-translate-y-0.5 sm:p-7"
        >
          <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-jade/60 to-transparent" />
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-jade/12 text-jade">
            <PhoneIcon />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-cream">
            Start a new call
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Set up a number, an objective, and the language. Aoun does the rest.
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-jade">
            Set it up
            <span className="transition-transform group-hover:translate-x-0.5">
              &rarr;
            </span>
          </span>
        </Link>

        <Link
          href="/app/history"
          className="card group p-6 transition-transform hover:-translate-y-0.5 sm:p-7"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5 text-cream">
            <HistoryIcon />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-cream">Call history</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Review past calls, their outcomes, and the full result of each one.
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-muted transition-colors group-hover:text-cream">
            View history
            <span className="transition-transform group-hover:translate-x-0.5">
              &rarr;
            </span>
          </span>
        </Link>
      </div>
    </div>
  );
}

function PhoneIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.5 3h3l1.5 4-2 1.5a11 11 0 0 0 5 5L15.5 11l4 1.5v3a2 2 0 0 1-2.2 2A16 16 0 0 1 4.5 5.2 2 2 0 0 1 6.5 3Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function HistoryIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 7v5l3 2M3.5 12a8.5 8.5 0 1 0 2.6-6.1M5 4v3h3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
