/**
 * Google Maps Routes API: real door-to-door transit time from the arrival
 * airport to the hotel area. Prices still come from the estimate table,
 * because Routes does not return fares for most cities.
 * NOT YET TESTED against a live key.
 */
import { findPlace, searchName } from "../world";
import { mockTransfers } from "./mock";
import type { TransferProvider } from "./types";

async function transitMinutes(from: string, to: string): Promise<number | null> {
  const res = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": process.env.GOOGLE_MAPS_API_KEY ?? "",
      "X-Goog-FieldMask": "routes.duration",
    },
    body: JSON.stringify({ origin: { address: from }, destination: { address: to }, travelMode: "TRANSIT" }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { routes?: Array<{ duration?: string }> };
  const d = json.routes?.[0]?.duration; // e.g. "3120s"
  return d ? Math.round(parseInt(d, 10) / 60) : null;
}

export const googleTransfers: TransferProvider = {
  name: "google-routes",
  async search(ctx) {
    const base = await mockTransfers.search(ctx);
    const place = findPlace(ctx.check.destination);
    const city = place ? searchName(place) : ctx.check.destination;
    const mins = await transitMinutes(`${city} airport`, `${city} city centre`);
    return base.map((t) => (t.id === "mock-public" && mins ? { ...t, minutes: mins, source: "google-routes+estimate" } : t));
  },
};
