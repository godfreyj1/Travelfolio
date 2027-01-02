/**
 * Whether customers can book flights with us. Test mode only, and never on the live site, until Godfrey's lawyer
 * answers whether we need a travel agency licence (docs/FLIGHT-BOOKING.md). There is no setting that turns on real bookings.
 */
import { modeOf } from "./payments";

/** Why booking is off, for the owner, or null when it is on. */
export function bookingOff(): string | null {
  if (process.env.FLIGHT_BOOKING !== "test") return "FLIGHT_BOOKING isn't set to test";
  if (process.env.RENDER) return "booking never runs on the live site";
  if (!(process.env.DUFFEL_ACCESS_TOKEN ?? "").trim().startsWith("duffel_test_")) return "it needs a Duffel test key (duffel_test_...)";
  if (modeOf("stripe") === "live") return "it needs a Stripe test key, and this one is live";
  return null;
}
export const bookingOn = () => bookingOff() === null;
