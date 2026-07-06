// WhatsApp Cloud API helpers. Server-only. All credentials come from env.

const GRAPH_VERSION = process.env.WHATSAPP_GRAPH_VERSION || "v21.0";

export function whatsappConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_TOKEN,
  );
}

// WhatsApp wants the number as digits with country code, no plus or spaces.
function toDigits(to: string): string {
  return to.replace(/[^\d]/g, "");
}

async function send(payload: Record<string, unknown>): Promise<boolean> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const token = process.env.WHATSAPP_TOKEN;
  if (!phoneNumberId || !token) return false;

  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`;
  // Two attempts to ride out a transient blip (rate limit, network hiccup).
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) return true;
      const detail = await res.text().catch(() => "");
      console.error(
        `WhatsApp send failed (attempt ${attempt}):`,
        res.status,
        detail.slice(0, 400),
      );
    } catch (err) {
      console.error(`WhatsApp send error (attempt ${attempt}):`, err);
    }
  }
  return false;
}

export function sendWhatsAppText(to: string, body: string): Promise<boolean> {
  return send({
    messaging_product: "whatsapp",
    to: toDigits(to),
    type: "text",
    text: { body, preview_url: false },
  });
}

export function sendWhatsAppLocation(
  to: string,
  latitude: number,
  longitude: number,
  name?: string | null,
  address?: string | null,
): Promise<boolean> {
  return send({
    messaging_product: "whatsapp",
    to: toDigits(to),
    type: "location",
    location: {
      latitude,
      longitude,
      name: name || undefined,
      address: address || undefined,
    },
  });
}
