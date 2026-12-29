/**
 * Budget solver: assembles flights, lodging (one hotel per city), travel
 * between cities, local transport, sightseeing and optional extras under the
 * traveller's hard cap, reserving an FX/fee buffer, and produces the three
 * columns of the Trip Blueprint (Balanced, Option A, Option B).
 */
import { extrasFor, transportParts } from "./costs";
import { compromisesOf } from "./compromise";
import { bufferRate } from "./currency";
import { sightTags } from "./places";
import * as live from "./providers";
import { mockActivities, mockFlights, mockHops, mockHotels, mockTransfers } from "./providers/mock";
import type { SearchContext } from "./providers/types";
import { tripHub } from "./hubs";
import { freeInsights } from "./insights";
import { CABIN_LABEL, CABINS } from "./labels";
import { flightLinks } from "./providers/flight-links";
import { estimateCar } from "./providers/cars";
import { levelText, wantsHome } from "./stay";
import { addDays, contextFor, hopsFor, OWN_FLIGHT, slicesFor } from "./trip";
import type {
  ActivityOption, BlueprintDetails, HolidayType, BudgetCheckInput, BudgetCheckResult, Cabin,
  CarOption, CostPart, FlightOption, HopOption, HotelOption, PlanLine, PlanOption, TransferOption,
} from "./types";

export { addDays, contextFor } from "./trip";

/** Days between leaving home and landing at the first stop (0 = same day). */
export const arrivalOffset = (f: FlightOption) => Math.max(0, f.legs[0]?.times.arriveDayOffset ?? 0);

export const MIN_CONNECTION_MINUTES = 90;

const rank = (c: Cabin) => CABINS.indexOf(c);
const shift = (c: Cabin, by: number) => CABINS[Math.min(3, Math.max(0, rank(c) + by))];

/** The same hotel standard in every city of the trip. */
interface Stay {
  tier: string;
  stars: number;
  hotels: HotelOption[];
  lodging: number;
  nightlyAvg: number;
}

interface Combo {
  flight: FlightOption;
  stay: Stay;
  transfer: TransferOption;
  acts: ActivityOption[];
  flightCost: number;
  hopsCost: number;
  carCost: number;
  extras: { amount: number; parts: CostPart[] };
  sub: number;
  buffer: number;
  total: number;
}

interface Profile {
  key: PlanOption["key"];
  title: string;
  w: { cabin: number; hotel: number; sights: number };
}

const EXTRA_LABEL: Partial<Record<CostPart["kind"], string>> = { insurance: "travel insurance allowance", meals: "meals & spending money", seats: "seat selection" };
/** One amount per kind of extra; the cities are in the parts. */
const extrasText = (parts: CostPart[]) => [...new Set(parts.map((p) => p.kind))]
  .map((k) => `${EXTRA_LABEL[k]} ${parts.filter((p) => p.kind === k).reduce((s, p) => s + p.amount, 0)}`).join(" · ");

const people = (ctx: SearchContext) => ctx.check.adults + ctx.check.childAges.length;

function cost(ctx: SearchContext, f: FlightOption, stay: Stay, hopsCost: number, carCost: number, t: TransferOption, acts: ActivityOption[]): Combo {
  const wantBags = ctx.bags ?? 1;
  const extraBags = Math.max(0, wantBags - f.bagsIncluded) * people(ctx) * f.legs.length;
  const flightCost = f.price + extraBags * f.bagFeeEach;
  const actsCost = acts.reduce((s, a) => s + a.price, 0);
  const extras = extrasFor(ctx.check, f, flightCost + stay.lodging + hopsCost);
  const sub = flightCost + stay.lodging + hopsCost + carCost + t.price + actsCost + extras.amount;
  const buffer = Math.round(sub * bufferRate(ctx.check.currency));
  return { flight: f, stay, transfer: t, acts, flightCost, hopsCost, carCost, extras, sub, buffer, total: sub + buffer };
}

/** The area the traveller asked to stay in, a wish that never outweighs a star or a cabin. */
const AREA_BONUS = 0.3;

function score(c: Combo, p: Profile, cap: number, area?: string) {
  return (
    (area && c.stay.tier.endsWith(`-${area}`) ? AREA_BONUS : 0) +
    p.w.cabin * (rank(c.flight.cabinOut) + rank(c.flight.cabinBack)) +
    p.w.hotel * (c.stay.stars - 2) +
    p.w.sights * 0.5 * c.acts.length -
    0.3 * c.flight.stops +
    0.5 * (1 - c.total / cap) // mild preference for leftover headroom
  );
}

function toPlan(c: Combo, p: Profile, ctx: SearchContext, hops: HopOption[], car?: CarOption): PlanOption {
  const cap = ctx.check.budget;
  const multi = c.stay.hotels.length > 1;
  const cabinTxt = c.flight.cabinOut === c.flight.cabinBack
    ? `${CABIN_LABEL[c.flight.cabinOut]}${multi ? " long-haul" : " return"}`
    : `${CABIN_LABEL[c.flight.cabinOut]} outbound, ${CABIN_LABEL[c.flight.cabinBack]} home`;
  const bags = ctx.bags ?? 1;
  const nights = c.stay.hotels.reduce((s, h) => s + h.nights, 0);
  const lines: PlanLine[] = [
    ...(ctx.check.ownFlights ? [] : [{ category: "flights" as const, label: `Flights (${c.flight.legs.length}) + ${bags} checked bag${bags === 1 ? "" : "s"}`, amount: c.flightCost,
      detail: `${cabinTxt} · ${c.flight.legs.map((l) => `${l.from}→${l.to}`).join(", ")} · ${c.flight.carrier}`, url: flightLinks(ctx.check, c.flight)[0].url }]),
    { category: "lodging", label: `Lodging (${nights} nights${multi ? `, ${c.stay.hotels.length} cities` : ""}, taxes incl.)`, amount: c.stay.lodging,
      detail: c.stay.hotels.map((h) => `${h.city}: ${levelText(h)}, ${h.proximity}`).join(" · "), url: c.stay.hotels[0].bookingUrl },
  ];
  if (hops.length) {
    lines.push({ category: "intercity", label: `Between cities (${hops.length} ${hops.length === 1 ? "journey" : "journeys"})`, amount: c.hopsCost,
      detail: hops.map((h) => h.label).join(" · "), url: hops[0].bookingUrl });
  }
  if (car) {
    lines.push({ category: "car", label: `Car hire (${car.days} day${car.days > 1 ? "s" : ""})`, amount: c.carCost, detail: `${car.label} · ${car.breakdown}`, url: car.bookingUrl });
  }
  lines.push(
    { category: "transport", label: "Airport & local transport", amount: c.transfer.price, detail: c.transfer.label, url: c.transfer.bookingUrl, parts: transportParts(ctx.check, c.transfer) },
    { category: "sightseeing", label: "Sightseeing & timed tickets", amount: c.acts.reduce((s, a) => s + a.price, 0),
      detail: c.acts.length ? c.acts.map((a) => (multi ? `${a.title} (${a.city})` : a.title)).join(", ") : "Free walks, parks and markets" },
  );
  if (c.extras.amount) {
    lines.push({ category: "extras", label: "Extras you asked us to include", amount: c.extras.amount, detail: extrasText(c.extras.parts), parts: c.extras.parts });
  }
  lines.push({ category: "buffer", label: `Contingency & FX buffer (${Math.round(bufferRate(ctx.check.currency) * 100)}%)`, amount: c.buffer,
    detail: "Held back for fare/FX drift before checkout" });
  return {
    key: p.key, title: p.title, lines, total: c.total, underCapBy: cap - c.total,
    flight: c.flight, hotels: c.stay.hotels, hops, car, transfer: c.transfer, activities: c.acts,
  };
}

/** Round-robin across cities so every stop gets something to do. */
function spreadActivities(acts: ActivityOption[], types: HolidayType[]): ActivityOption[] {
  const fit = (a: ActivityOption) => sightTags(a.title).filter((t) => types.includes(t as HolidayType)).length;
  const byCity = new Map<string, ActivityOption[]>();
  for (const a of [...acts].sort((x, y) => fit(y) - fit(x) || x.price - y.price)) {
    byCity.set(a.city, [...(byCity.get(a.city) ?? []), a]);
  }
  const lists = [...byCity.values()];
  const out: ActivityOption[] = [];
  for (let i = 0; lists.some((l) => l[i]); i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}

export interface SolveResult {
  options: PlanOption[];
  cheapest: PlanOption | null;
  /** When nothing fits exactly: the plan inside the cap that gives up least, or else the cheapest. */
  closest?: PlanOption;
  /** The lowest price of exactly what was asked for, over the cap or not. */
  asRequested?: number;
  fits: boolean;
  noFlights?: boolean;
  /** There are flights, but they land after the first stay is over. */
  tooShort?: boolean;
}

/** "quick" looks at the request and one step down, "lower" at every step down, "full" also at upgrades. */
type SolveMode = "quick" | "lower" | "full";

export async function solve(check: BudgetCheckInput, details?: BlueprintDetails, mode: SolveMode = "full", estimateOnly = false): Promise<SolveResult> {
  const { flights, hotels, transfers, activities, hops: hopProvider } = estimateOnly
    ? { flights: mockFlights, hotels: mockHotels, transfers: mockTransfers, activities: mockActivities, hops: mockHops }
    : live;
  const ctx = contextFor(check, details);
  const reqOut = check.cabin;
  const reqBack = check.returnCabin ?? check.cabin;

  const pairs: Array<[Cabin, Cabin]> = [[reqOut, reqBack], ["economy", "economy"]];
  if (mode !== "quick") pairs.push([shift(reqOut, -1), reqBack], [shift(reqOut, -1), shift(reqBack, -1)]);
  if (mode === "full") pairs.push([shift(reqOut, 1), reqBack]);
  const uniquePairs = [...new Map(pairs.map((p) => [p.join("/"), p])).values()];
  const minStars = check.hotelStars ?? 3;
  const starsList = mode === "full" ? [2, 3, 4, 5] : [2, 3, 4, 5].filter((s) => s <= minStars && (mode === "lower" || s >= minStars - 1));

  const [flightLists, hotelLists, transferList, actList, hopList] = await Promise.all([
    check.ownFlights ? [[OWN_FLIGHT]] : Promise.all(uniquePairs.map(([o, b]) => flights.search(ctx, slicesFor(check, ctx.itinerary, o, b)))),
    // Stops after the first don't depend on the flight; the first stop is searched per arrival day below.
    Promise.all(ctx.itinerary.slice(1).map((stop) => Promise.all(starsList.map((s) => hotels.search(ctx, stop, s))).then((l) => l.flat()))),
    transfers.search(ctx),
    activities.search(ctx),
    // A hire car covers any move between cities made while it's rented.
    Promise.all(hopsFor(check, ctx.itinerary)
      .filter((h) => !check.carHire || h.date < check.carHire.pickupDate || h.date > check.carHire.dropoffDate)
      .map((h) => hopProvider.hop(ctx, h.from, h.to, h.date))),
  ]);
  // Connections must be at least 90 minutes (or the traveller's longer minimum).
  const minConn = Math.max(MIN_CONNECTION_MINUTES, (details?.minLayoverHours ?? 0) * 60);
  const connecting = flightLists.flat().filter((f) => f.legs.every((l) => l.times.minConnectionMinutes === undefined || l.times.minConnectionMinutes >= minConn));
  // A flight that lands when the first stay is already over leaves no night there.
  const allFlights = connecting.filter((f) => arrivalOffset(f) < ctx.itinerary[0].nights);

  // The first hotel night starts when the outbound flight lands, which can be
  // a day or two after departure (overnight long-haul). Search the first stop
  // once per arrival day that any flight has.
  const offsets = [...new Set(allFlights.map(arrivalOffset))];
  const firstStop = ctx.itinerary[0];
  const firstLists = new Map(await Promise.all(offsets.map(async (off) => {
    const stop = { ...firstStop, checkin: addDays(firstStop.checkin, off), nights: Math.max(0, firstStop.nights - off) };
    const list = (await Promise.all(starsList.map((s) => hotels.search(ctx, stop, s)))).flat();
    return [off, list] as const;
  })));

  // Group hotels into stays: the same standard and area type in every city.
  const staysByOffset = new Map<number, Stay[]>();
  for (const [off, firstList] of firstLists) {
    const lists = [firstList, ...hotelLists];
    const stays: Stay[] = [];
    for (const tier of new Set(firstList.map((h) => h.tier))) {
      const hs = lists.map((list) => list.find((h) => h.tier === tier));
      if (hs.some((h) => !h)) continue;
      const hotelsForTier = hs as HotelOption[];
      const lodging = hotelsForTier.reduce((s, h) => s + (h.nightly + h.taxesPerNight) * h.nights * h.rooms, 0);
      const nights = Math.max(1, hotelsForTier.reduce((s, h) => s + h.nights, 0));
      stays.push({ tier, stars: hotelsForTier[0].stars, hotels: hotelsForTier, lodging, nightlyAvg: lodging / nights });
    }
    staysByOffset.set(off, stays);
  }
  const hopsCost = hopList.reduce((s, h) => s + h.price, 0);
  const car = check.carHire ? estimateCar(check.carHire, check.currency) : undefined;
  const carCost = car?.price ?? 0;

  const ground = details?.ground ?? ["public"];
  let allTransfers = transferList.filter((t) => t.id !== "mock-self");
  if (ground.includes("self")) allTransfers = transferList.filter((t) => t.id === "mock-self");
  else if (!ground.includes("public")) allTransfers = allTransfers.filter((t) => t.id !== "mock-public");
  if (!allTransfers.length) allTransfers = transferList;

  const actsSorted = spreadActivities(actList, check.holidayTypes ?? []);
  const maxActs = Math.min(actsSorted.length, Math.min(8, 3 + ctx.itinerary.length));

  const pw = { cabin: { cabin: 3, hotel: 1, sights: 1 }, hotel: { cabin: 1, hotel: 3, sights: 1 }, sightseeing: { cabin: 1, hotel: 1, sights: 3 } }[details?.priority ?? "cabin"];
  const combos: Combo[] = [];
  for (const f of allFlights) for (const s of staysByOffset.get(arrivalOffset(f)) ?? []) for (const t of allTransfers) {
    for (let n = 0; n <= maxActs; n++) combos.push(cost(ctx, f, s, hopsCost, carCost, t, actsSorted.slice(0, n)));
  }
  if (!combos.length) return { options: [], cheapest: null, fits: false, noFlights: true, tooShort: connecting.length > 0 && !allFlights.length };
  const cheapestCombo = combos.reduce((a, b) => (b.total < a.total ? b : a));
  const fits = combos.filter((c) => c.total <= check.budget);
  const cabinSum = (c: Combo) => rank(c.flight.cabinOut) + rank(c.flight.cabinBack);
  const area = details?.neighbourhood === "any" ? undefined : details?.neighbourhood;
  const best = (list: Combo[], p: Profile) => list.sort((a, b) => score(b, p, check.budget, area) - score(a, p, check.budget, area))[0];
  const isRequested = (f: FlightOption) => f.cabinOut === reqOut && f.cabinBack === reqBack;
  const plan = (c: Combo, p: Profile) => toPlan(c, p, ctx, hopList, car);
  const options: PlanOption[] = [];

  // Balanced: requested cabin and hotel level, weights from the traveller's priority slider.
  const pBal: Profile = { key: "balanced", title: "Recommended plan (balanced)", w: pw };
  const bal = best(fits.filter((c) => isRequested(c.flight) && c.stay.stars === minStars), pBal);

  if (bal) {
    options.push(plan(bal, pBal));

    // Option A: upgrade the flight and pay for it with the stay. If no upgrade
    // fits, keep the cabin and show the cheaper-stay version with more spare budget.
    const pA: Profile = { key: "option_a", title: "Option A: upgrade flight, trim stay", w: { cabin: 4, hotel: 0.3, sights: 0.3 } };
    const aFloor = Math.max(2, minStars - 1);
    const upgraded = fits.filter((c) => c.stay.stars >= aFloor && c.stay.stars <= minStars && cabinSum(c) > cabinSum(bal) && rank(c.flight.cabinBack) >= rank(reqBack) && rank(c.flight.cabinOut) >= rank(reqOut));
    const a = upgraded.length
      ? best(upgraded, pA)
      : best(fits.filter((c) => isRequested(c.flight) && c.stay.stars >= aFloor && c.stay.stars <= minStars && c.stay.lodging < bal.stay.lodging), { ...pA, w: { cabin: 1, hotel: 0, sights: 1 } });
    if (a) options.push(plan(a, { ...pA, title: check.ownFlights ? "Option A: cheaper stay" : !upgraded.length ? "Option A: same cabin, cheaper stay" : a.stay.lodging < bal.stay.lodging ? pA.title : "Option A: upgrade flight" }));

    // Option B: a better stay than the balanced plan, allowing savings on one leg.
    const pB: Profile = { key: "option_b", title: "Option B: better stay", w: { cabin: 0.5, hotel: 4, sights: 1 } };
    const better = fits.filter((c) => c.stay.stars <= Math.min(5, minStars + 1) &&
      (c.stay.stars > bal.stay.stars || (c.stay.stars === bal.stay.stars && c.stay.nightlyAvg > bal.stay.nightlyAvg)) &&
      rank(c.flight.cabinBack) >= rank(reqBack) && rank(c.flight.cabinOut) >= rank(reqOut) - 1 && cabinSum(c) <= cabinSum(bal));
    const b = best(better, pB);
    if (b) options.push(plan(b, { ...pB, title: cabinSum(b) < cabinSum(bal) ? "Option B: better stay, split cabin" : "Option B: better stay" }));
  }
  const cheapest = plan(cheapestCombo, { key: "balanced", title: "Lowest possible", w: pw });
  const steps = (c: Combo) => Math.max(0, rank(reqOut) - rank(c.flight.cabinOut)) + Math.max(0, rank(reqBack) - rank(c.flight.cabinBack)) + Math.max(0, minStars - c.stay.stars);
  const near = fits.length ? fits.reduce((a, b) => (steps(b) - steps(a) || b.total - a.total) < 0 ? b : a) : cheapestCombo;
  const closest = plan(near, { key: "balanced", title: fits.length ? "Closest possible plan" : "Closest possible (over your cap)", w: pw });
  const asked = combos.filter((c) => isRequested(c.flight) && c.stay.stars === minStars);
  const asRequested = asked.length ? Math.min(...asked.map((c) => c.total)) : undefined;
  return { options, cheapest, closest, asRequested, fits: Boolean(bal) };
}

/** Step 1: free budget check. */
export async function budgetCheck(check: BudgetCheckInput): Promise<BudgetCheckResult> {
  let r = await solve(check, undefined, "quick");
  // The quick search skips some lower levels. Look at them all before saying what fits, so this agrees with the preview.
  const skipped = (check.hotelStars ?? 3) > 3 || [check.cabin, check.returnCabin ?? check.cabin].some((c) => c !== "economy");
  if (r.cheapest && !r.fits && skipped) r = await solve(check, undefined, "lower");
  const empty = { flights: 0, lodging: 0, intercity: 0, car: 0, transport: 0, sightseeing: 0, extras: 0, buffer: 0 };
  if (!r.cheapest) {
    const connect = tripHub(check);
    return {
      verdict: "unrealistic",
      message: r.tooShort
        ? "This trip is too short: the flights land after your stay in the first city would be over. Add at least one night there."
        : check.routing === "direct" && connect
        ? `We couldn't find direct flights from ${connect.home.city} for this trip. Choose "flexible routing" to connect through a larger airport such as ${connect.hub.city}.`
        : check.routing === "direct"
        ? "We couldn't find direct flights for this routing. Choose \"flexible routing\" to include connections of 90 minutes or more."
        : "We couldn't find flights that meet the connection rules on this route.",
      split: empty, cheapestPossible: 0, currency: check.currency, usingLiveData: false,
    };
  }
  const cheapestPlan = r.cheapest;
  const best = r.options.find((o) => o.key === "balanced");
  // Without a plan as requested, show the same one as the preview: the plan inside the cap that gives up least.
  const adjusted = !best && r.closest && r.closest.underCapBy >= 0 ? r.closest : undefined;
  const ref = best ?? adjusted ?? cheapestPlan;
  const get = (c: PlanLine["category"]) => ref.lines.find((l) => l.category === c)?.amount ?? 0;
  const split = {
    flights: get("flights"), lodging: get("lodging"), intercity: get("intercity"), car: get("car"), transport: get("transport"),
    sightseeing: get("sightseeing"), extras: get("extras"), buffer: get("buffer"),
  };

  const home = wantsHome(check);
  let verdict: BudgetCheckResult["verdict"];
  let message: string;
  if (best && best.underCapBy >= check.budget * 0.1) {
    verdict = "feasible";
    message = check.ownFlights ? "Your budget works with room to spare at the level of stay you chose."
      : home ? "Your budget works with room to spare in the cabin class and level of apartment or house you chose." : "Your budget works with room to spare in the cabin class and hotel level you chose.";
  } else if (best) {
    verdict = "tight";
    message = "It fits, but only just. A Blueprint will show you where to trade off to stay safely under.";
  } else if (adjusted) {
    verdict = "adjusted";
    message = r.asRequested ? "What you chose costs more than your budget. The trip fits like this:" : "We couldn't find exactly what you chose. The trip fits your budget like this:";
  } else {
    verdict = "unrealistic";
    message = "Even the cheapest version of this trip is above your cap. Try more budget, fewer days or cities, or another destination.";
  }
  return { verdict, message, split, cheapestPossible: cheapestPlan.total, ...(adjusted && { changes: compromisesOf(check, adjusted), asRequested: r.asRequested }), currency: check.currency, usingLiveData: false, insights: freeInsights(check, split.flights) };
}
