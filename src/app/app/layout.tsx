import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out-button";
import { FREE_STARTER_CREDITS } from "@/lib/billing";

// Protected shell for the signed-in app. Middleware already guards these routes;
// this is a second check and also gives every page the same chrome.
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Credits live in app_metadata (server-managed). Undefined means the lazy
  // starter grant has not run yet, so display the starter amount.
  const appMeta = (user.app_metadata ?? {}) as { credits?: number };
  const credits =
    typeof appMeta.credits === "number"
      ? appMeta.credits
      : FREE_STARTER_CREDITS;

  return (
    <div className="flex min-h-dvh flex-col">
      <header
        className="sticky top-0 z-20 border-b border-line-soft bg-ink/95"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="aoun-wide flex items-center justify-between py-3.5">
          <Link href="/app" className="inline-flex">
            <Logo markSize={28} />
          </Link>
          <div className="flex items-center gap-2.5">
            <Link
              href="/app/settings"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-ink-soft px-3 py-1.5 text-sm font-medium text-cream transition-colors hover:border-jade-deep"
              title="Call credits and settings"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-jade" aria-hidden="true" />
              {credits} {credits === 1 ? "call" : "calls"}
            </Link>
            <Link
              href="/app/settings"
              aria-label="Settings"
              className="rounded-lg border border-line p-2 text-muted transition-colors hover:border-jade-deep hover:text-cream"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z"
                  stroke="currentColor"
                  strokeWidth="1.7"
                />
                <path
                  d="M19.3 12a7.3 7.3 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7.3 7.3 0 0 0-2-1.2L14.5 3h-5l-.4 2.7a7.3 7.3 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7.3 7.3 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7.3 7.3 0 0 0 2 1.2l.4 2.7h5l.4-2.7a7.3 7.3 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.07-.4.1-.8.1-1.2Z"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
            <SignOutButton />
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>
    </div>
  );
}
