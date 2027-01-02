/** Turns the traveller's search into concrete stops, dates and flight slices. */
import { addDays } from "./dates";
import { plain, type Translate } from "./i18n";
import { suggestedStops } from "./country-trips";
import { distanceKm } from "./places";
import { findPlace, sameLand, startFor } from "./world";
import type { SearchContext, Slice, StopPlan } from "./providers/types";
import type { BlueprintDetails, BudgetCheckInput, Cabin, FlightOption } from "./types";

export { addDays };

/** Fills stops, days and destination consistently for all three trip types. */
export function normalizeCheck(input: BudgetCheckInput): BudgetCheckInput {
  const c = { ...input, extras: input.extras ?? { insurance: false, dailySpend: false, seats: false } };
  const home = startFor(c.origin);
  if (!home) throw new Error("Trips start in Portugal, South Africa, Australia or Brazil for now. Choose a departure city from the list.");
  c.origin = home.code;
  if (c.ownFlights) {
    // Nothing about the flights is ours to choose, so those answers must not colour the plan.
    Object.assign(c, { cabin: "economy", returnCabin: undefined, routing: "flexible", flexDays: 0, extras: { ...c.extras, seats: false } });
    if (c.flightPattern === "multi_city") c.flightPattern = "open_jaw";
  }
  if (c.tripType === "country" && c.country && !c.stops?.length) c.stops = suggestedStops(c.country, c.days, c.origin);
  if (c.tripType === "single" || !c.stops?.length) c.stops = [{ code: c.destination, nights: Math.max(1, c.days - 1) }];
  c.stops = c.stops.filter((s) => findPlace(s.code)).map((s) => ({ code: s.code, nights: Math.max(1, Math.round(s.nights)) }));
  if (!c.stops.length) throw new Error("Unknown destination");
  if (!c.ownFlights) for (const s of [c.stops[0], c.stops[c.stops.length - 1]]) {
    if (airportOf(s.code) === airportOf(c.origin)) throw new Error(`There is no flight to ${findPlace(s.code)!.city} from where you start, because both use the same airport. Choose another first and last city.`);
  }
  c.days = c.stops.reduce((a, s) => a + s.nights, 0) + 1;
  c.destination = c.stops[0].code;
  if (c.carHire && c.carHire.dropoffDate > addDays(c.departDate, c.days - 1)) throw new Error("Car drop-off is after your trip ends");
  if (c.stops.length === 1) c.flightPattern = "return";
  c.flightPattern = c.flightPattern ?? "open_jaw";
  return c;
}

export function itineraryFor(check: BudgetCheckInput): StopPlan[] {
  let date = check.departDate;
  return check.stops.map((s) => {
    const plan = { code: s.code, nights: s.nights, checkin: date, checkout: addDays(date, s.nights) };
    date = plan.checkout;
    return plan;
  });
}

export const airportOf = (code: string) => findPlace(code)?.airportCode ?? code;

/** Neighbouring cities, such as Kyoto and Nara, have no flight between them: they share an airport or are a short ride apart. */
function goByLand(from: string, to: string): boolean {
  const [a, b] = [findPlace(from), findPlace(to)];
  return airportOf(from) === airportOf(to) || Boolean(a && b && distanceKm(a, b) < 150 && sameLand(a, b));
}

/** Flights for the chosen pattern. Long-haul legs use the requested cabins; flights between cities are economy. */
export function slicesFor(check: BudgetCheckInput, it: StopPlan[], cabinOut: Cabin, cabinBack: Cabin): Slice[] {
  const first = it[0];
  const last = it[it.length - 1];
  const home = check.origin;
  if (check.flightPattern === "return" || it.length === 1) {
    return [
      { from: home, to: airportOf(first.code), date: first.checkin, cabin: cabinOut, longHaul: true },
      { from: airportOf(first.code), to: home, date: last.checkout, cabin: cabinBack, longHaul: true },
    ];
  }
  if (check.flightPattern === "open_jaw") {
    return [
      { from: home, to: airportOf(first.code), date: first.checkin, cabin: cabinOut, longHaul: true },
      { from: airportOf(last.code), to: home, date: last.checkout, cabin: cabinBack, longHaul: true },
    ];
  }
  const slices: Slice[] = [{ from: home, to: airportOf(first.code), date: first.checkin, cabin: cabinOut, longHaul: true }];
  for (let i = 1; i < it.length; i++) {
    if (goByLand(it[i - 1].code, it[i].code)) continue; // hopsFor covers it
    slices.push({ from: airportOf(it[i - 1].code), to: airportOf(it[i].code), date: it[i].checkin, cabin: "economy", longHaul: false });
  }
  slices.push({ from: airportOf(last.code), to: home, date: last.checkout, cabin: cabinBack, longHaul: true });
  return slices;
}

/** Ground or short-flight moves between cities that the main tickets don't cover. */
export function hopsFor(check: BudgetCheckInput, it: StopPlan[]): Array<{ from: string; to: string; date: string }> {
  const hops = it.slice(1).map((s, i) => ({ from: it[i].code, to: s.code, date: s.checkin }));
  if (check.flightPattern === "multi_city") return hops.filter((h) => goByLand(h.from, h.to));
  // Return pattern: get back to the first city to fly home (same day as the flight).
  if (check.flightPattern === "return" && it.length > 1) hops.push({ from: it[it.length - 1].code, to: it[0].code, date: it[it.length - 1].checkout });
  // A city without its own airport needs a hop to/from the gateway too; covered by airport transfers.
  return hops;
}

export function contextFor(check: BudgetCheckInput, details?: BlueprintDetails): SearchContext {
  const it = itineraryFor(check);
  return {
    check,
    itinerary: it,
    nights: it.reduce((a, s) => a + s.nights, 0),
    returnDate: it[it.length - 1].checkout,
    maxStops: check.routing === "direct" ? 0 : (details?.maxStops ?? 2),
    bags: details?.bags,
    paid: Boolean(details?.email), // the preview uses details without an email (pipeline.ts)
  };
}

const PATTERN_LABEL = { return: "return flights", open_jaw: "open-jaw flights", multi_city: "multi-city flights" } as const;
export const patternLabel = (check: BudgetCheckInput, t: Translate = plain) => t(check.ownFlights ? "your own flights" : check.stops?.length > 1 ? PATTERN_LABEL[check.flightPattern] : "return flights");
/** Stands in for flights the traveller already has: no price, no times, nothing to link to. */
export const OWN_FLIGHT: FlightOption = {
  id: "own", carrier: "Your own flights", legs: [], cabinOut: "economy", cabinBack: "economy", stops: 0, bagsIncluded: 0, bagFeeEach: 0, refundable: false, price: 0, source: "own",
};

const cityOf = (code: string) => findPlace(code)?.city ?? code;

/** "Lisbon → Tokyo" or "Lisbon → Rome, Florence, Venice". */
export function tripTitle(check: BudgetCheckInput, t: Translate = plain): string {
  const stops = check.stops?.length ? check.stops : [{ code: check.destination, nights: check.days - 1 }];
  return `${t(cityOf(check.origin))} → ${stops.map((s) => t(cityOf(s.code))).join(", ")}`;
}

/** "Rome 4 nights → Florence 3 nights" for multi-city trips, else "". */
export function routeLine(check: BudgetCheckInput, t: Translate = plain): string {
  if (!check.stops || check.stops.length < 2) return "";
  return check.stops.map((s) => `${t(cityOf(s.code))} ${t(s.nights > 1 ? "{n} nights" : "{n} night", { n: s.nights })}`).join(" → ");
}
