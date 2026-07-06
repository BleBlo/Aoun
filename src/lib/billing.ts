import type { createAdminClient } from "@/lib/supabase/admin";

// Credit accounting for pay-per-call billing. Server-only.
//
// Credits are stored in auth app_metadata, which ONLY the service role can
// write. Never store credits in user_metadata: that is client-editable via
// supabase.auth.updateUser, so users could grant themselves calls.
//
// The calls table doubles as the usage ledger (one row per placed call), so a
// separate transactions table is not needed for v1. When a payment provider is
// wired in, checkout success calls grantCredits.

type Admin = ReturnType<typeof createAdminClient>;

export const FREE_STARTER_CREDITS = 3;

export type Bundle = {
  id: string;
  name: string;
  calls: number;
  priceAed: number;
  tagline: string;
};

// Aligned with the pitch's unit economics (~AED 11 per call list price, volume
// discount on bigger bundles). Purely config; edit freely.
export const BUNDLES: Bundle[] = [
  {
    id: "starter",
    name: "Starter",
    calls: 5,
    priceAed: 49,
    tagline: "For the occasional errand",
  },
  {
    id: "plus",
    name: "Plus",
    calls: 15,
    priceAed: 129,
    tagline: "For regular hand-offs",
  },
  {
    id: "family",
    name: "Family",
    calls: 40,
    priceAed: 299,
    tagline: "Share with the household",
  },
];

export function findBundle(id: string): Bundle | null {
  return BUNDLES.find((b) => b.id === id) ?? null;
}

// Reads the balance, lazily granting the free starter credits on first touch
// so every account gets a working trial without a schema change.
export async function getCredits(admin: Admin, userId: string): Promise<number> {
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data.user) throw new Error("Could not load the account.");
  const meta = (data.user.app_metadata ?? {}) as { credits?: number };
  if (typeof meta.credits === "number") return meta.credits;
  await setCredits(admin, userId, FREE_STARTER_CREDITS);
  return FREE_STARTER_CREDITS;
}

async function setCredits(admin: Admin, userId: string, credits: number) {
  const value = Math.max(0, Math.round(credits));
  const { error } = await admin.auth.admin.updateUserById(userId, {
    app_metadata: { credits: value },
  });
  if (error) throw new Error("Could not update the balance.");
  return value;
}

export async function grantCredits(
  admin: Admin,
  userId: string,
  amount: number,
): Promise<number> {
  const current = await getCredits(admin, userId);
  return setCredits(admin, userId, current + amount);
}

// Deducts one credit. Returns the new balance, or null if there was none to
// spend. Read-modify-write is acceptable at v1 concurrency; a Postgres ledger
// with an atomic decrement is the scale-up path.
export async function debitOneCredit(
  admin: Admin,
  userId: string,
): Promise<number | null> {
  const current = await getCredits(admin, userId);
  if (current <= 0) return null;
  return setCredits(admin, userId, current - 1);
}

// Returns a credit when a call failed to start (the user got nothing for it).
export async function refundOneCredit(admin: Admin, userId: string) {
  try {
    await grantCredits(admin, userId, 1);
  } catch (err) {
    console.error("Failed to refund credit for", userId, err);
  }
}
