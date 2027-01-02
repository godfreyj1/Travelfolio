import { duffelFlights } from "./duffel";
import { ignavFlights, ignavOn } from "./ignav";
import { googleTransfers } from "./google-routes";
import { nuiteeHotels } from "./nuitee";
import { mockActivities, mockFlights, mockHops, mockHotels, mockTransfers } from "./mock";
import type { ActivityProvider, FlightProvider, HopProvider, HotelProvider, TransferProvider } from "./types";

/**
 * Picks a live provider when its key is configured, otherwise the estimate.
 * A live failure falls back to the estimate so a paid order is never lost;
 * the option's `source` tells the automatic checks (src/lib/verify.ts) which one was used.
 */
function withFallback<T extends { name: string }, A extends unknown[], R>(
  live: T & { search: (...a: A) => Promise<R[]> },
  fallback: { search: (...a: A) => Promise<R[]> },
  enabled: boolean,
) {
  return {
    name: enabled ? live.name : "estimate",
    async search(...args: A): Promise<R[]> {
      if (!enabled) return fallback.search(...args);
      try {
        const r = await live.search(...args);
        return r.length ? r : fallback.search(...args);
      } catch (err) {
        console.error(`[providers] ${live.name} failed, using estimate`, err);
        return fallback.search(...args);
      }
    },
  };
}

// Flights: one supplier at a time. Ignav needs its key and FLIGHT_SUPPLIER=ignav (docs/FLIGHT-DATA.md).
export const flights: FlightProvider = ignavOn()
  ? withFallback(ignavFlights, mockFlights, true)
  : withFallback(duffelFlights, mockFlights, Boolean(process.env.DUFFEL_ACCESS_TOKEN));
// Hotels: Nuitée names real hotels with live prices when NUITEE_API_KEY is set;
// otherwise star level + area estimates with a Booking.com search link.
export const hotels: HotelProvider = withFallback(nuiteeHotels, mockHotels, Boolean(process.env.NUITEE_API_KEY));
export const transfers: TransferProvider = withFallback(googleTransfers, mockTransfers, Boolean(process.env.GOOGLE_MAPS_API_KEY));
// Activities: GetYourGuide/Viator partner APIs need partner approval first.
// Links carry GETYOURGUIDE_PARTNER_ID when set.
export const activities: ActivityProvider = mockActivities;
// Between-city trains/coaches: estimates plus a route-planner link until a rail API is connected.
export const hops: HopProvider = mockHops;

export function liveProviders() {
  return { flights: flights.name, hotels: hotels.name, transfers: transfers.name, activities: activities.name };
}
