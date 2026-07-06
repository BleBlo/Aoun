// Best-effort geocoding of a place name into coordinates for the WhatsApp
// location pin. Returns null if no key is set, the query is empty, or anything
// fails. Callers must treat a null result as "no pin", never as an error.

export type GeocodeResult = {
  lat: number;
  lng: number;
  formattedAddress: string;
};

export async function geocodePlace(
  name?: string | null,
  address?: string | null,
): Promise<GeocodeResult | null> {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  const query = [name, address].filter(Boolean).join(", ").trim();
  if (!key || !query) return null;

  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
      query,
    )}&key=${key}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      results?: Array<{
        formatted_address?: string;
        geometry?: { location?: { lat: number; lng: number } };
      }>;
    };
    const result = data.results?.[0];
    const loc = result?.geometry?.location;
    if (!loc) return null;
    return {
      lat: loc.lat,
      lng: loc.lng,
      formattedAddress: result?.formatted_address ?? query,
    };
  } catch {
    return null;
  }
}
