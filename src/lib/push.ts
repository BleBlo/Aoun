import webpush from "web-push";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/database.types";

// Web Push delivery. Server-only. Sends to every subscription the user has
// registered and prunes the ones the browser has revoked.

type Admin = ReturnType<typeof createAdminClient>;

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
};

// Single source of truth for the public key: the same NEXT_PUBLIC_ var the
// browser subscribes with (NEXT_PUBLIC_ vars are readable server-side too).
// A separate server-only copy could silently diverge and break every send.
function publicKey(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY
  );
}

function pushConfigured(): boolean {
  return Boolean(publicKey() && process.env.VAPID_PRIVATE_KEY);
}

type StoredSubscription = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

function isSubscription(value: Json): value is StoredSubscription & Json {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const v = value as { endpoint?: unknown; keys?: unknown };
  return typeof v.endpoint === "string" && typeof v.keys === "object";
}

export async function sendPushToUser(
  admin: Admin,
  userId: string,
  payload: PushPayload,
): Promise<void> {
  if (!pushConfigured()) return;

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:hello@aoun.app",
    publicKey()!,
    process.env.VAPID_PRIVATE_KEY!,
  );

  const { data: rows, error } = await admin
    .from("push_subscriptions")
    .select("id, subscription")
    .eq("user_id", userId);
  if (error || !rows?.length) return;

  const body = JSON.stringify(payload);
  await Promise.all(
    rows.map(async (row) => {
      if (!isSubscription(row.subscription)) return;
      try {
        await webpush.sendNotification(row.subscription, body);
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        // 404/410 mean the browser revoked this subscription; clean it up.
        if (status === 404 || status === 410) {
          await admin.from("push_subscriptions").delete().eq("id", row.id);
        } else {
          console.error("Push send failed:", status ?? err);
        }
      }
    }),
  );
}
