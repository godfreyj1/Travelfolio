/**
 * Automatic Blueprint checks, run by the platform after every draft (no
 * person). Two kinds:
 *  - rule checks the platform can always prove itself (budget arithmetic,
 *    cap, 90-minute connections, every night covered, car inside the trip);
 *  - source checks: which parts came from a live third-party API and which
 *    are still estimates. An estimate is never labelled as verified.
 */
import { MIN_CONNECTION_MINUTES } from "./solver";
import { wantsHome } from "./stay";
import { addDays } from "./trip";
import type { BlueprintDetails, BudgetCheckInput, PartCheck, PlanOption } from "./types";

const CAP = "Hard budget cap";

/** The approved API each part needs before it can be shown as a live price. */
export const NEEDS: Record<string, string> = {
  Flights: "a live flight supplier (docs/FLIGHT-DATA.md)",
  Hotels: "Nuitée (set NUITEE_API_KEY; NUITEE_WHITELABEL_URL for direct booking links)",
  "Apartments and houses": "Nuitée (set NUITEE_API_KEY), or Duffel Stays once Duffel gives access",
  "Between cities": "a rail and coach API, e.g. Trainline Partner Solutions or Rail Europe",
  "Car hire": "a car-hire broker API, e.g. DiscoverCars or Rentalcars partner feed",
  "Airport & local transport": "transit fares (Google Routes gives journey times only)",
  Sightseeing: "an activities API, e.g. GetYourGuide or Viator partner API",
  "Entry & visa rules": "a visa and entry-rules API, e.g. Sherpa or IATA Timatic",
};

function source(part: string, sources: string[], at: string): PartCheck {
  if (sources.some((s) => s.endsWith("-test"))) {
    return { part, status: "estimate", source: sources.join(", "), checkedAt: at,
      note: "Test-mode fare from our flight supplier, not a bookable live price. Confirm the price on the booking link before you pay.",
      needs: `${NEEDS[part] ?? "a supplier API"}: switch to a live-mode token` };
  }
  const live = sources.length > 0 && sources.every((s) => !s.includes("estimate"));
  const partly = !live && sources.some((s) => s !== "estimate");
  const name = [...new Set(sources.flatMap((s) => s.split("+")).filter((s) => s !== "estimate"))].join(", ");
  return live
    ? { part, status: "live", source: name, checkedAt: at, note: `Live price from ${name}. Prices can still change until you book.` }
    : { part, status: "estimate", source: partly ? `${name} + estimate` : "estimate", checkedAt: at,
        note: `${partly ? `Journey times from ${name}; price is` : "Price is"} a Travelfolio estimate. Confirm it on the booking link before you pay.`, needs: NEEDS[part] ?? "a supplier API" };
}

export function verifyBlueprint(check: BudgetCheckInput, details: BlueprintDetails, options: PlanOption[], hasEntry: boolean): PartCheck[] {
  const at = new Date().toISOString();
  const out: PartCheck[] = [];
  const rule = (part: string, ok: boolean, good: string, bad: string) =>
    out.push({ part, status: ok ? "passed" : "failed", source: "Travelfolio checks", checkedAt: at, note: ok ? good : bad });

  if (!options.length) {
    rule("Flights found", false, "", "No flights met the routing and connection rules.");
    return out;
  }
  // Rule checks on every option the customer sees.
  const sumsOk = options.every((o) => Math.abs(o.lines.reduce((s, l) => s + l.amount, 0) - o.total) <= 1);
  rule("Budget arithmetic", sumsOk, "Every line adds up to the totals shown.", "A total doesn't match its lines.");
  const capOk = options[0].underCapBy >= 0;
  rule(CAP, capOk, "The recommended plan is under your cap, including the buffer.", "Even the closest plan is over the cap.");
  const minConn = Math.max(MIN_CONNECTION_MINUTES, details.minLayoverHours * 60);
  if (!check.ownFlights) {
    const connOk = options.every((o) => o.flight.legs.every((l) => l.times.minConnectionMinutes === undefined || l.times.minConnectionMinutes >= minConn));
    rule("Connections", connOk, `Every connection is at least ${Math.round(minConn)} minutes.`, `A connection is shorter than ${Math.round(minConn)} minutes.`);
    const directOk = check.routing !== "direct" || options.every((o) => o.flight.legs.every((l) => l.times.stops === 0));
    rule("Direct flights", directOk, check.routing === "direct" ? "All flights are direct, as you asked." : "Connections allowed, as you asked.", "A flight has a stop although you asked for direct only.");
  }
  // The first night is the night the outbound flight lands; nights on the plane need no hotel.
  const landing = (o: PlanOption) => check.ownFlights ? check.departDate : addDays(o.flight.legs[0].times.date, o.flight.legs[0].times.arriveDayOffset);
  const arrivalOk = options.every((o) => o.hotels[0]?.checkin === landing(o));
  const home = wantsHome(check);
  if (home) rule("Stay from arrival", arrivalOk, `Your first night in the apartment or house starts on ${landing(options[0])}, the day you land.`, "The first check-in doesn't match the day the flight lands.");
  else rule("Hotel from arrival", arrivalOk, `Your first hotel night starts on ${landing(options[0])}, the day you land.`, "The first hotel check-in doesn't match the day the flight lands.");
  const end = addDays(check.departDate, check.days - 1);
  const nightsFor = (o: PlanOption) => Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${landing(o)}T00:00:00Z`)) / 86_400_000);
  const nightsOk = options.every((o) => o.hotels.reduce((s, h) => s + h.nights, 0) === nightsFor(o));
  rule("Every night covered", nightsOk, `${home ? "An apartment or house" : "A hotel"} is ${home ? "planned" : "booked"} for all ${nightsFor(options[0])} nights from landing to departure.`,
    home ? "Some nights have no place to stay, or a night is paid twice." : "Some nights have no hotel, or a night is paid twice.");
  if (check.carHire) {
    const carOk = check.carHire.pickupDate >= check.departDate && check.carHire.dropoffDate <= end;
    rule("Car hire dates", carOk, "The car is collected and returned within your trip.", "The car dates fall outside the trip.");
  }

  // Where each priced part came from (recommended plan).
  const o = options[0];
  if (!check.ownFlights) out.push(source("Flights", [o.flight.source], at));
  out.push(source(home ? "Apartments and houses" : "Hotels", o.hotels.map((h) => h.source), at));
  if (o.hops.length) out.push(source("Between cities", o.hops.map((h) => h.source), at));
  if (o.car) out.push(source("Car hire", [o.car.source], at));
  out.push(source("Airport & local transport", [o.transfer.source], at));
  if (o.activities.length) out.push(source("Sightseeing", o.activities.map((a) => a.source), at));
  if (hasEntry) {
    out.push({ part: "Entry & visa rules", status: "estimate", source: "AI draft", checkedAt: at,
      note: "General guidance only. Confirm with the official government or airline source before you travel.", needs: NEEDS["Entry & visa rules"] });
  }
  return out;
}

export const allLive = (checks: PartCheck[]) => checks.every((c) => c.status === "live" || c.status === "passed");
/** A person must solve a failed check. A plan over the cap goes to the customer to accept or decline, unless they already have one. */
export const blocks = (checks: PartCheck[], delivered: boolean) => checks.some((c) => c.status === "failed" && (delivered || c.part !== CAP));
