/**
 * Budget solver: assembles flights, lodging, ground transport and sightseeing
 * under the traveller's hard cap, reserving an FX/fee buffer, and produces the
 * three columns of the Trip Blueprint (Balanced, Option A, Option B).
 */
import { bufferRate } from "./currency";
import { sightTags } from "./places";
import * as live from "./providers";
import { mockActivities, mockFlights, mockHotels, mockTransfers } from "./providers/mock";
import type { SearchContext } from "./providers/types";
import type {
  ActivityOption, BlueprintDetails, HolidayType, BudgetCheckInput, BudgetCheckResult, Cabin,
  FlightOption, HotelOption, PlanLine, PlanOption, TransferOption,
} from "./types";

export const CABINS: Cabin[] = ["economy", "premium_economy", "business", "first"];
export const MIN_CONNECTION_MINUTES = 90;

export const CABIN_LABEL: Record<Cabin, string> = {
  economy: "Economy", premium_economy: "Premium Economy", business: "Business", first: "First",
};
const rank = (c: Cabin) => CABINS.indexOf(c);
const shift = (c: Cabin, by: number) => CABINS[Math.min(3, Math.max(0, rank(c) + by))];

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function contextFor(check: BudgetCheckInput, details?: BlueprintDetails): SearchContext {
  const nights = Math.max(1, check.days - 1);
  return {
    check,
    nights,
    returnDate: addDays(check.departDate, nights),
    maxStops: check.routing === "direct" ? 0 : (details?.maxStops ?? 2),
    bags: details?.bags,
  };
}

interface Combo {
  flight: FlightOption;
  hotel: HotelOption;
  transfer: TransferOption;
  acts: ActivityOption[];
  flightCost: number;
  lodging: number;
  sub: number;
  buffer: number;
  total: number;
}

interface Profile {
  key: PlanOption["key"];
  title: string;
  w: { cabin: number; hotel: number; sights: number };
  minStars: number;
  maxActs: number;
  allowCabins: (f: FlightOption) => boolean;
}

function cost(ctx: SearchContext, f: FlightOption, h: HotelOption, t: TransferOption, acts: ActivityOption[]): Combo {
  const people = ctx.check.adults + ctx.check.childAges.length;
  const wantBags = ctx.bags ?? 1;
  const extraBags = Math.max(0, wantBags - f.bagsIncluded) * people * 2; // both directions
  const flightCost = f.price + extraBags * f.bagFeeEach;
  const lodging = (h.nightly + h.taxesPerNight) * h.nights * h.rooms;
  const actsCost = acts.reduce((s, a) => s + a.price, 0);
  const sub = flightCost + lodging + t.price + actsCost;
  const buffer = Math.round(sub * bufferRate(ctx.check.currency));
  return { flight: f, hotel: h, transfer: t, acts, flightCost, lodging, sub, buffer, total: sub + buffer };
}

function score(c: Combo, p: Profile, cap: number) {
  return (
    p.w.cabin * (rank(c.flight.cabinOut) + rank(c.flight.cabinBack)) +
    p.w.hotel * (c.hotel.stars - 2) +
    p.w.sights * 0.5 * c.acts.length -
    0.3 * c.flight.stops -
    0.2 * (c.flight.refundable ? 0 : 1) * 0 + // refundability not scored yet
    0.5 * (1 - c.total / cap) // mild preference for leftover headroom
  );
}

function toPlan(c: Combo, p: Profile, ctx: SearchContext): PlanOption {
  const cap = ctx.check.budget;
  const cabinTxt = c.flight.cabinOut === c.flight.cabinBack
    ? `${CABIN_LABEL[c.flight.cabinOut]} return`
    : `${CABIN_LABEL[c.flight.cabinOut]} outbound, ${CABIN_LABEL[c.flight.cabinBack]} return`;
  const bags = ctx.bags ?? 1;
  const lines: PlanLine[] = [
    { category: "flights", label: `Flights + ${bags} checked bag${bags === 1 ? "" : "s"}`, amount: c.flightCost,
      detail: `${cabinTxt} · ${c.flight.outbound} · ${c.flight.carrier}`, url: c.flight.bookingUrl },
    { category: "lodging", label: `Lodging (${c.hotel.nights} nights, taxes incl.)`, amount: c.lodging,
      detail: `${c.hotel.name} · ${c.hotel.proximity} · ${c.hotel.nightly + c.hotel.taxesPerNight}/night`, url: c.hotel.bookingUrl },
    { category: "transport", label: "Airport & city transport", amount: c.transfer.price, detail: c.transfer.label, url: c.transfer.bookingUrl },
    { category: "sightseeing", label: "Sightseeing & timed tickets", amount: c.acts.reduce((s, a) => s + a.price, 0),
      detail: c.acts.length ? c.acts.map((a) => a.title).join(", ") : "Free walks, parks and markets" },
    { category: "buffer", label: `Contingency & FX buffer (${Math.round(bufferRate(ctx.check.currency) * 100)}%)`, amount: c.buffer,
      detail: "Held back for fare/FX drift before checkout" },
  ];
  return {
    key: p.key, title: p.title, lines, total: c.total, underCapBy: cap - c.total,
    flight: c.flight, hotel: c.hotel, transfer: c.transfer, activities: c.acts,
  };
}

export interface SolveResult {
  options: PlanOption[];
  cheapest: PlanOption | null;
  fits: boolean;
  noFlights?: boolean;
}

export async function solve(check: BudgetCheckInput, details?: BlueprintDetails, mode: "quick" | "full" = "full", estimateOnly = false): Promise<SolveResult> {
  const { flights, hotels, transfers, activities } = estimateOnly
    ? { flights: mockFlights, hotels: mockHotels, transfers: mockTransfers, activities: mockActivities }
    : live;
  const ctx = contextFor(check, details);
  const reqOut = check.cabin;
  const reqBack = check.returnCabin ?? check.cabin;

  const pairs: Array<[Cabin, Cabin]> = [[reqOut, reqBack], ["economy", "economy"]];
  if (mode === "full") {
    pairs.push([shift(reqOut, -1), reqBack], [shift(reqOut, 1), reqBack], [shift(reqOut, -1), shift(reqBack, -1)]);
  }
  const uniquePairs = [...new Map(pairs.map((p) => [p.join("/"), p])).values()];
  const minStars = check.hotelStars ?? 3;
  const starsList = mode === "full" ? [2, 3, 4, 5] : [...new Set([Math.max(2, minStars - 1), minStars])];

  const [flightLists, hotelLists, transferList, actList] = await Promise.all([
    Promise.all(uniquePairs.map(([o, b]) => flights.search(ctx, o, b))),
    Promise.all(starsList.map((s) => hotels.search(ctx, s))),
    transfers.search(ctx),
    activities.search(ctx),
  ]);
  // Connections must be at least 90 minutes (or the traveller's longer minimum).
  const minConn = Math.max(MIN_CONNECTION_MINUTES, (details?.minLayoverHours ?? 0) * 60);
  const connOk = (t: { minConnectionMinutes?: number }) => t.minConnectionMinutes === undefined || t.minConnectionMinutes >= minConn;
  const allFlights = flightLists.flat().filter((f) => connOk(f.outTimes) && connOk(f.backTimes));
  const allHotels = hotelLists.flat();
  const ground = details?.ground ?? ["public"];
  let allTransfers = transferList.filter((t) => t.id !== "mock-self");
  if (ground.includes("self")) allTransfers = transferList.filter((t) => t.id === "mock-self");
  else if (!ground.includes("public")) allTransfers = allTransfers.filter((t) => t.id !== "mock-public");
  if (!allTransfers.length) allTransfers = transferList;
  // Activities matching the holiday type first, then cheapest.
  const types = check.holidayTypes ?? [];
  const fit = (a: ActivityOption) => sightTags(a.title).filter((t) => types.includes(t as HolidayType)).length;
  const actsSorted = [...actList].sort((a, b) => fit(b) - fit(a) || a.price - b.price);

  const pw = { cabin: { cabin: 3, hotel: 1, sights: 1 }, hotel: { cabin: 1, hotel: 3, sights: 1 }, sightseeing: { cabin: 1, hotel: 1, sights: 3 } }[details?.priority ?? "cabin"];
  const combos: Combo[] = [];
  for (const f of allFlights) for (const h of allHotels) for (const t of allTransfers) {
    for (let n = 0; n <= Math.min(4, actsSorted.length); n++) combos.push(cost(ctx, f, h, t, actsSorted.slice(0, n)));
  }
  if (!combos.length) return { options: [], cheapest: null, fits: false, noFlights: true };
  const cheapestCombo = combos.reduce((a, b) => (b.total < a.total ? b : a));
  const fits = combos.filter((c) => c.total <= check.budget);
  const cabinSum = (c: Combo) => rank(c.flight.cabinOut) + rank(c.flight.cabinBack);
  const best = (list: Combo[], p: Profile) => list.sort((a, b) => score(b, p, check.budget) - score(a, p, check.budget))[0];
  const isRequested = (f: FlightOption) => f.cabinOut === reqOut && f.cabinBack === reqBack;
  const options: PlanOption[] = [];

  // Balanced: requested cabin, lodging floor respected, weights from the traveller's priority slider.
  const pBal: Profile = { key: "balanced", title: "Recommended plan (balanced)", w: pw, minStars, maxActs: 4, allowCabins: isRequested };
  const bal = best(fits.filter((c) => isRequested(c.flight) && c.hotel.stars === minStars), pBal);

  if (bal) {
    options.push(toPlan(bal, pBal, ctx));

    // Option A: upgrade the flight and pay for it with the stay. If no upgrade
    // fits, keep the cabin and show the cheaper-stay version with more spare budget.
    const pA: Profile = { key: "option_a", title: "Option A: upgrade flight, trim stay", w: { cabin: 4, hotel: 0.3, sights: 0.3 }, minStars: 2, maxActs: 2, allowCabins: () => true };
    const aFloor = Math.max(2, minStars - 1);
    const upgraded = fits.filter((c) => c.hotel.stars >= aFloor && c.hotel.stars <= minStars && cabinSum(c) > cabinSum(bal) && rank(c.flight.cabinBack) >= rank(reqBack) && rank(c.flight.cabinOut) >= rank(reqOut));
    const a = upgraded.length
      ? best(upgraded, pA)
      : best(fits.filter((c) => isRequested(c.flight) && c.hotel.stars >= aFloor && c.hotel.stars <= minStars && c.lodging < bal.lodging), { ...pA, title: "Option A: same cabin, cheaper stay", w: { cabin: 1, hotel: 0, sights: 1 } });
    if (a) options.push(toPlan(a, { ...pA, title: !upgraded.length ? "Option A: same cabin, cheaper stay" : a.lodging < bal.lodging ? pA.title : "Option A: upgrade flight" }, ctx));

    // Option B: a better stay than the balanced plan, allowing economy-style savings on one leg.
    const pB: Profile = { key: "option_b", title: "Option B: better stay", w: { cabin: 0.5, hotel: 4, sights: 1 }, minStars: 2, maxActs: 4, allowCabins: () => true };
    const better = fits.filter((c) => c.hotel.stars <= Math.min(5, minStars + 1) &&
      (c.hotel.stars > bal.hotel.stars || (c.hotel.stars === bal.hotel.stars && c.hotel.nightly > bal.hotel.nightly)) &&
      rank(c.flight.cabinBack) >= rank(reqBack) && rank(c.flight.cabinOut) >= rank(reqOut) - 1 && cabinSum(c) <= cabinSum(bal));
    const b = best(better, pB);
    if (b) options.push(toPlan(b, { ...pB, title: cabinSum(b) < cabinSum(bal) ? "Option B: better stay, split cabin" : "Option B: better stay" }, ctx));
  }
  const cheapest = toPlan(cheapestCombo, { key: "balanced", title: "Lowest possible", w: pw, minStars: 2, maxActs: 0, allowCabins: () => true }, ctx);
  return { options, cheapest, fits: Boolean(bal) };
}

/** Step 1: free budget check. */
export async function budgetCheck(check: BudgetCheckInput): Promise<BudgetCheckResult> {
  const r = await solve(check, undefined, "quick");
  if (!r.cheapest) {
    return {
      verdict: "unrealistic",
      message: check.routing === "direct"
        ? "We couldn't find direct flights on this route. Choose \"flexible routing\" to include connections of 90 minutes or more."
        : "We couldn't find flights that meet the connection rules on this route.",
      split: { flights: 0, lodging: 0, transport: 0, sightseeing: 0, buffer: 0 },
      cheapestPossible: 0, currency: check.currency, usingLiveData: false,
    };
  }
  const cheapestPlan = r.cheapest;
  const best = r.options.find((o) => o.key === "balanced");
  const ref = best ?? cheapestPlan;
  const get = (c: PlanLine["category"]) => ref.lines.find((l) => l.category === c)?.amount ?? 0;
  const split = { flights: get("flights"), lodging: get("lodging"), transport: get("transport"), sightseeing: get("sightseeing"), buffer: get("buffer") };

  // Cheapest version that keeps the requested cabin, 3-star stay and public transport.
  let verdict: BudgetCheckResult["verdict"];
  let message: string;
  if (best && best.underCapBy >= check.budget * 0.1) {
    verdict = "feasible";
    message = "Your budget works with room to spare in the cabin class you chose.";
  } else if (best) {
    verdict = "tight";
    message = "It fits, but only just. A Blueprint will show you where to trade off to stay safely under.";
  } else {
    verdict = "unrealistic";
    message = cheapestPlan.total <= check.budget
      ? "Your cabin class doesn't fit this budget, but the trip does in a lower cabin. A Blueprint will show the closest trade-offs."
      : "Even the cheapest version of this trip is above your cap. Try more budget, fewer days, or another destination.";
  }
  return { verdict, message, split, cheapestPossible: cheapestPlan.total, currency: check.currency, usingLiveData: false };
}
