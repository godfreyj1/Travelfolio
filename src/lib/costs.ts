/** How the transport and extras amounts are made up, so the Blueprint can show every part. */
import { convert } from "./currency";
import { dailySpendEur } from "./places";
import { findPlace } from "./world";
import type { BudgetCheckInput, CostPart, FlightOption, TransferOption } from "./types";

export const peopleIn = (check: BudgetCheckInput) => check.adults + check.childAges.length;
/** The arrival day counts too, so the first city has one day more than its nights. */
const stopsOf = (check: BudgetCheckInput) => check.stops.map((s, i) => ({ code: s.code, place: findPlace(s.code), days: s.nights + (i === 0 ? 1 : 0) }));

/** Trips to and from airports, as a share of a return trip per city. */
function airportRuns(check: BudgetCheckInput): Array<{ kind: "arrival" | "departure"; index: number }> {
  const last = check.stops.length - 1;
  const both = (index: number) => [{ kind: "arrival" as const, index }, { kind: "departure" as const, index }];
  if (last === 0 || check.flightPattern === "return") return both(0);
  if (check.flightPattern === "open_jaw") return [{ kind: "arrival", index: 0 }, { kind: "departure", index: last }];
  return check.stops.flatMap((_, i) => (i === 0 ? both(0).slice(0, 1) : i === last ? both(last).slice(1) : both(i)));
}

/** In EUR, before rounding. Places hold prices for a return trip to the airport, so one way is half. */
function transportItems(check: BudgetCheckInput, isPrivate: boolean): CostPart[] {
  const n = peopleIn(check);
  const stops = stopsOf(check);
  return [
    ...airportRuns(check).map(({ kind, index }): CostPart => {
      const p = stops[index].place;
      return { kind, city: stops[index].code, ...(isPrivate ? { private: true } : {}), amount: !p ? 0 : (isPrivate ? p.airportTransferPrivate * Math.ceil(n / 3) : p.airportTransferPublic * n) / 2 };
    }),
    ...stops.map((s): CostPart => ({ kind: "transit", city: s.code, days: s.days, amount: (s.place?.transitPerDay ?? 0) * s.days * n })),
  ];
}
const sum = (parts: CostPart[]) => parts.reduce((s, p) => s + p.amount, 0);

export function transportEur(check: BudgetCheckInput): { transit: number; pub: number; priv: number } {
  const [pub, priv] = [false, true].map((x) => transportItems(check, x));
  const transit = sum(pub.filter((p) => p.kind === "transit"));
  return { transit, pub: sum(pub) - transit, priv: sum(priv) - transit };
}

/** The parts of the chosen transport, rounded so that they add up to its price. Undefined when they don't belong to it, as when our rates changed since. */
export function transportParts(check: BudgetCheckInput, t: TransferOption): CostPart[] | undefined {
  const parts = transportItems(check, t.id === "mock-private");
  const exact = convert(sum(parts), check.currency);
  if (exact !== t.price) return undefined;
  const rounded = parts.map((p) => ({ ...p, amount: convert(p.amount, check.currency) }));
  const biggest = rounded.reduce((a, b) => (b.amount > a.amount ? b : a));
  biggest.amount += exact - sum(rounded);
  return rounded;
}

/** `insured` is what the insurance covers: flights, lodging and travel between cities. */
export function extrasFor(check: BudgetCheckInput, f: FlightOption, insured: number): { amount: number; parts: CostPart[] } {
  const x = check.extras;
  const parts: CostPart[] = [];
  if (x?.insurance) parts.push({ kind: "insurance", amount: Math.round(insured * 0.05) });
  if (x?.dailySpend) {
    for (const s of stopsOf(check)) if (s.place) parts.push({ kind: "meals", city: s.code, days: s.days, amount: convert(dailySpendEur(s.place), check.currency) * s.days * peopleIn(check) });
  }
  if (x?.seats) {
    const flights = f.legs.filter((l) => l.cabin === "economy" || l.cabin === "premium_economy").length;
    if (flights) parts.push({ kind: "seats", flights, amount: convert(20 * flights * peopleIn(check), check.currency) });
  }
  return { amount: sum(parts), parts };
}
