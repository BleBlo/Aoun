import { createAdminClient } from "@/lib/supabase/admin";
import { callStatusKind } from "@/lib/calls";
import {
  sendWhatsAppText,
  sendWhatsAppLocation,
  whatsappConfigured,
} from "@/lib/whatsapp";
import { sendPushToUser } from "@/lib/push";
import { refundOneCredit } from "@/lib/billing";
import type { Call, CallUpdate } from "@/lib/database.types";

type Admin = ReturnType<typeof createAdminClient>;

function composeSummary(call: Call): string {
  const kind = callStatusKind(call);
  const head =
    kind === "success"
      ? "Call completed"
      : kind === "followup"
        ? "Needs your follow-up"
        : "Could not complete";

  const lines = [`Aoun: ${head}`];
  if (call.summary) lines.push("", call.summary);

  const extra: string[] = [];
  if (call.result_details) extra.push(`Details: ${call.result_details}`);
  if (call.confirmation_reference)
    extra.push(`Reference: ${call.confirmation_reference}`);
  if (call.follow_up_needed) extra.push(`Next: ${call.follow_up_needed}`);
  if (extra.length) lines.push("", ...extra);

  lines.push("", `Called ${call.target_number}`);
  return lines.join("\n");
}

// The WhatsApp number to message: the caller's own number from their profile.
// The env fallback exists for development demos only; in production a user
// without a saved number simply gets no WhatsApp (never someone else's phone).
async function resolveRecipient(
  admin: Admin,
  userId: string | null,
): Promise<string | null> {
  if (userId) {
    try {
      const { data } = await admin.auth.admin.getUserById(userId);
      const wa = (
        data.user?.user_metadata as { whatsapp?: string } | undefined
      )?.whatsapp;
      if (wa && wa.trim()) return wa.trim();
    } catch {
      // Fall through to the dev-only fallback below.
    }
  }
  if (process.env.NODE_ENV === "production") return null;
  return process.env.WHATSAPP_RECIPIENT?.trim() || null;
}

// Atomically finalize a call and run the post-call side effects exactly once.
// The conditional update (status not already "ended") is the idempotency guard,
// so the webhook and the polling path cannot both send WhatsApp. Returns the
// finalized row, or null if it was already finalized elsewhere.
export async function finalizeCallResult(
  admin: Admin,
  callId: string,
  fields: CallUpdate,
): Promise<Call | null> {
  const { data: updated } = await admin
    .from("calls")
    .update({ ...fields, status: "ended" })
    .eq("id", callId)
    .neq("status", "ended")
    .select("*")
    .maybeSingle();

  if (!updated) return null;

  // A failed call with no summary means the line never connected (ElevenLabs
  // produces a transcript summary for any conversation that actually happened).
  // The user got nothing, so the credit goes back. Safe from double-refunds
  // because only one caller ever wins the guarded update above.
  if (updated.user_id && updated.outcome === "failed" && !updated.summary) {
    await refundOneCredit(admin, updated.user_id);
  }

  if (whatsappConfigured()) {
    const to = await resolveRecipient(admin, updated.user_id);
    if (to) {
      const sent = await sendWhatsAppText(to, composeSummary(updated));
      if (!sent) {
        console.error(
          `WhatsApp summary not delivered for call ${updated.id} (check the WHATSAPP_TOKEN and the 24h window).`,
        );
      }
      if (updated.place_lat != null && updated.place_lng != null) {
        await sendWhatsAppLocation(
          to,
          updated.place_lat,
          updated.place_lng,
          updated.place_name,
          updated.place_address,
        );
      }
    }
  }

  // Web push to the installed PWA. Never blocks or fails the finalize.
  if (updated.user_id) {
    try {
      const kind = callStatusKind(updated);
      await sendPushToUser(admin, updated.user_id, {
        title:
          kind === "success"
            ? "Call completed"
            : kind === "followup"
              ? "Call needs your follow-up"
              : "Call could not be completed",
        body: updated.summary || "Open Aoun to see the result.",
        url: `/app/call/${updated.id}`,
      });
    } catch (err) {
      console.error("Push notification failed:", err);
    }
  }

  return updated;
}
