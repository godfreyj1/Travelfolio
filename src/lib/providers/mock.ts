/**
 * Stand-in providers. Prices are generated from the reference table in
 * places.ts so the whole flow works before any live API key is configured.
 * Every option carries source "estimate" so the automatic checks and the customer
 * page can tell estimates from live quotes.
 */
import { convert } from "../currency";
import { hubFor } from "../hubs";
import { SEASON_FACTOR, distanceKm, seasonOf, sightTags, type Place } from "../places";
import type { ActivityOption, Cabin, FlightLeg, FlightOption, HopOption, HotelOption, LegTimes, TransferOption } from "../types";
import { bigAirport, findPlace, goodRail, sameLand, searchName } from "../world";
import { activitySearchLink, flightSearchLink, legSearchLink, hotelSearchLink, railSearchLink, transitLink } from "./links";
import type { ActivityProvider, FlightProvider, HopProvider, HotelProvider, SearchContext, TransferProvider } from "./types";

const CABIN_MULT: Record<Cabin, number> = { economy: 1, premium_economy: 1.7, business: 3.4, first: 6 };
const STAR_MULT: Record<number, number> = { 2: 0.65, 3: 1, 4: 1.5, 5: 2.4 };

function placeOrThrow(code: string): Place {
  const p = findPlace(code);
  if (!p) throw new Error(`No estimate data for ${code}. Supported: see places.ts`);
  return p;
}

/** One-way per-person economy fare in EUR from great-circle distance. */
function oneWayEconomyEur(a: Place, b: Place) {
  return 35 + 0.042 * distanceKm(a, b);
}

function people(ctx: SearchContext) {
  return ctx.check.adults + ctx.check.childAges.length;
}

function travellers(ctx: SearchContext) {
  // Children over 1 pay roughly 75% of adult fare in this estimate.
  return ctx.check.adults + ctx.check.childAges.filter((a) => a >= 2).length * 0.75;
}

/** Minutes -> "HH:MM" on a 24h clock, plus how many days it rolled over. */
function clock(mins: number): { hhmm: string; dayOffset: number } {
  const dayOffset = Math.floor(mins / 1440);
  const m = ((mins % 1440) + 1440) % 1440;
  return { hhmm: `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`, dayOffset };
}

function legTimes(from: Place, to: Place, date: string, departMins: number, stops: number, connections: number[], km = distanceKm(from, to)): LegTimes {
  const flyMins = Math.round((km / 820) * 60 + 40 + stops * 25);
  const arriveLocal = departMins + flyMins + connections.reduce((a, b) => a + b, 0) + (to.utc - from.utc) * 60;
  const a = clock(arriveLocal);
  return {
    date, depart: clock(departMins).hhmm, arrive: a.hhmm, arriveDayOffset: a.dayOffset, stops,
    minConnectionMinutes: connections.length ? Math.min(...connections) : undefined,
  };
}

/** Time to change planes between the flight from a smaller city and the main one. */
const HUB_WAIT = 120;

const fmtConn = (m: number) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;

interface Variant { key: string; stops: number; mult: number; carrier: string; depart: number; conns: number[] }

const LONG_HAUL: Variant[] = [
  { key: "ns", stops: 0, mult: 1.25, carrier: "Nonstop airline (estimate)", depart: 10 * 60 + 5, conns: [] },
  { key: "1s", stops: 1, mult: 1.0, carrier: "Airline via a hub (estimate)", depart: 7 * 60 + 40, conns: [160] },
  { key: "1t", stops: 1, mult: 0.93, carrier: "Airline via a hub, short connection (estimate)", depart: 6 * 60 + 10, conns: [65] },
  { key: "2s", stops: 2, mult: 0.88, carrier: "Budget airlines, 2 connections (estimate)", depart: 6 * 60 + 15, conns: [105, 125] },
];

export const mockFlights: FlightProvider = {
  name: "estimate",
  async search(ctx, slices) {
    const pax = travellers(ctx);
    const variants = LONG_HAUL.filter((v) => ctx.maxStops === undefined || v.stops <= ctx.maxStops);
    const first = placeOrThrow(slices[0].from);
    const dest = placeOrThrow(slices[0].to);
    const link = flightSearchLink(slices.map((s) => ({ from: s.from, to: s.to, date: s.date })), slices[0].cabin, ctx.check.adults);
    const out: FlightOption[] = [];
    for (const v of variants) {
      let price = 0;
      let ok = true;
      const legs: FlightLeg[] = slices.map((s, i) => {
        const a = placeOrThrow(s.from);
        const b = placeOrThrow(s.to);
        // A smaller home city first needs a flight to a larger airport, and from it on the way back.
        const out = s.from === ctx.check.origin, back = s.to === ctx.check.origin;
        const hub = out ? hubFor(a, b) : back ? hubFor(b, a) : undefined;
        const [from, to] = [out && hub ? hub : a, back && hub ? hub : b];
        const km = distanceKm(from, to);
        // Long-haul legs follow the variant; short regional legs are nonstop.
        const regionalNonstop = !s.longHaul || km < 3000;
        // No nonstop this far in the estimate, or to a small airport from far away.
        if (s.longHaul && v.stops === 0 && (km >= 9500 || (km >= 3000 && !(bigAirport(from) && bigAirport(to))))) ok = false;
        const mainStops = regionalNonstop && !s.longHaul ? 0 : v.stops;
        const stops = mainStops + (hub ? 1 : 0);
        if (hub && stops > (ctx.maxStops ?? 2)) ok = false;
        const mainConns = mainStops === 0 ? [] : v.conns;
        const conns = !hub ? mainConns : out ? [HUB_WAIT, ...mainConns] : [...mainConns, HUB_WAIT];
        const mult = mainStops === 0 && !s.longHaul ? 1 : v.mult;
        const season = SEASON_FACTOR[seasonOf(b.country === first.country ? a.country : b.country, s.date)].flight;
        price += (oneWayEconomyEur(from, to) * CABIN_MULT[s.cabin] * mult + (hub ? oneWayEconomyEur(out ? a : b, hub) : 0)) * season * pax;
        const depart = i === 0 ? v.depart : s.longHaul ? (v.depart + 13 * 60) % 1440 : 9 * 60 + 30;
        const stopTxt = stops === 0 ? "nonstop" : `${stops} stop${stops > 1 ? "s" : ""}, ${conns.map(fmtConn).join(" + ")} connection${conns.length > 1 ? "s" : ""}`;
        return { from: s.from, to: s.to, cabin: s.cabin, summary: `${a.city} → ${b.city}, ${stopTxt}`, times: legTimes(a, b, s.date, depart, stops, conns, hub ? km + distanceKm(out ? a : b, hub) : km), ...(hub ? { via: hub.code } : {}),
          searchUrl: legSearchLink(s.from, s.to, s.date, s.cabin, ctx.check.adults) };
      });
      if (!ok) continue;
      const premium = slices[0].cabin !== "economy" || slices[slices.length - 1].cabin !== "economy";
      out.push({
        id: `mock-${slices.map((s) => s.cabin[0]).join("")}-${v.key}-${slices.length}`,
        carrier: v.stops === 0 && legs.some((l) => l.via) ? "Airline via a hub (estimate)" : v.carrier,
        legs,
        cabinOut: slices[0].cabin,
        cabinBack: slices[slices.length - 1].cabin,
        stops: Math.max(...legs.map((l) => l.times.stops)),
        bagsIncluded: premium ? 1 : 0,
        bagFeeEach: convert(v.stops === 0 ? 70 : 60, ctx.check.currency),
        refundable: false,
        price: convert(price, ctx.check.currency),
        bookingUrl: link,
        source: "estimate",
      });
    }
    void dest;
    return out;
  },
};

/** The sight a hotel's location is measured against: best match for the holiday type. */
export function mainAttraction(d: Place, types: string[] = []): string {
  if (d.general) return `${d.city} centre`;
  // Landmarks only: day trips, tours and cruises aren't somewhere you stay near.
  const landmarks = d.sights.filter((s) => !/tour|trip|cruise|safari|show|dinner|class|day$/i.test(s.title));
  const match = landmarks.find((s) => sightTags(s.title).some((t) => types.includes(t)));
  return (match ?? landmarks[0])?.title ?? `${d.city} centre`;
}

export const mockHotels: HotelProvider = {
  name: "estimate",
  async search(ctx, stop, stars) {
    const d = placeOrThrow(stop.code);
    const mult = (STAR_MULT[stars] ?? 1) * SEASON_FACTOR[seasonOf(d.country, stop.checkin)].hotel;
    const anchor = mainAttraction(d, ctx.check.holidayTypes);
    const areas = [
      { key: "central", area: "central, walkable to main sights", f: 1.15, prox: `about 10 minutes' walk to ${anchor}` },
      { key: "rail", area: "near a main rail or transit stop", f: 1.0, prox: `about 20 minutes by public transport to ${anchor}` },
    ];
    return areas.map<HotelOption>((a) => ({
      id: `mock-${d.code}-h${stars}-${a.key}`,
      tier: `${stars}-${a.key}`,
      city: d.city,
      checkin: stop.checkin,
      name: `${stars}-star hotel in ${d.city}`,
      stars,
      area: a.area,
      proximity: a.prox,
      nightly: convert(d.hotel3Star * mult * a.f, ctx.check.currency),
      taxesPerNight: convert(d.touristTaxPerNight, ctx.check.currency),
      nights: stop.nights,
      rooms: ctx.check.rooms,
      bookingUrl: hotelSearchLink(searchName(d), stop.checkin, stop.checkout, ctx.check.adults, ctx.check.rooms, stars),
      source: "estimate",
    }));
  },
};

/** Local transport across all stops: airport runs at the gateway(s) plus daily transit in each city. */
export const mockTransfers: TransferProvider = {
  name: "estimate",
  async search(ctx) {
    const n = people(ctx);
    const c = ctx.check.currency;
    const stops = ctx.itinerary.map((s) => ({ p: placeOrThrow(s.code), nights: s.nights }));
    const days = ctx.check.days;
    const transit = stops.reduce((sum, s, i) => sum + s.p.transitPerDay * (s.nights + (i === 0 ? 1 : 0)) * n, 0);
    // Airport runs: prices in places.ts are per person for a return trip to the airport.
    const pat = ctx.check.flightPattern;
    const last = stops.length - 1;
    const share = (i: number) =>
      pat === "return" ? (i === 0 ? 1 : 0) : pat === "open_jaw" ? (i === 0 || i === last ? 0.5 : 0) : (i === 0 || i === last ? (last === 0 ? 1 : 0.5) : 1);
    const pub = stops.reduce((sum, s, i) => sum + s.p.airportTransferPublic * n * share(i), 0);
    const priv = stops.reduce((sum, s, i) => sum + s.p.airportTransferPrivate * Math.ceil(n / 3) * share(i), 0);
    const cityNames = stops.map((s) => s.p.city).join(", ");
    const first = stops[0].p;
    return [
      { id: "mock-public", label: `Airport rail/bus + local transit cards (${days} days: ${cityNames})`, price: convert(pub + transit, c), minutes: 60,
        bookingUrl: transitLink(`${searchName(first)} airport`, `${searchName(first)} city centre`), source: "estimate" },
      { id: "mock-self", label: `You arrange transport as needed (allowance for airport trips and ${days} days of local travel)`, price: convert(pub + transit, c), minutes: 60, source: "estimate" },
      { id: "mock-private", label: `Private airport transfers + local transit cards (${days} days)`, price: convert(priv + transit, c), minutes: 45,
        bookingUrl: transitLink(`${searchName(first)} airport`, `${searchName(first)} city centre`), source: "estimate" },
    ] satisfies TransferOption[];
  },
};

/** Between cities: train/coach when close, a short flight when far or a ferry across a short stretch of sea. */
export const mockHops: HopProvider = {
  name: "estimate",
  async hop(ctx, from, to, date) {
    const a = placeOrThrow(from);
    const b = placeOrThrow(to);
    const km = distanceKm(a, b);
    const n = people(ctx);
    const c = ctx.check.currency;
    const byLand = sameLand(a, b);
    const oneAirport = (a.airportCode ?? a.code) === (b.airportCode ?? b.code);
    if (!byLand && (km <= 160 || oneAirport)) {
      return {
        from, to, mode: "ferry", date, source: "estimate",
        label: `Ferry ${a.city} → ${b.city}`,
        price: convert((15 + 0.35 * km) * n, c),
        minutes: Math.round((km / 40) * 60 + 60),
        bookingUrl: railSearchLink(a.city, b.city),
      };
    }
    if ((byLand && km <= 750) || oneAirport) {
      const rail = goodRail(a, b);
      const perKm = a.country === "JP" ? 0.22 : rail ? 0.13 : 0.07;
      const mode: HopOption["mode"] = rail ? "rail" : "coach";
      return {
        from, to, mode, date, source: "estimate",
        label: `${rail ? "Train" : "Coach/transfer"} ${a.city} → ${b.city}`,
        price: convert((12 + perKm * km) * n, c),
        minutes: Math.round((km / (rail ? (a.country === "JP" ? 220 : 140) : 70)) * 60 + 30),
        bookingUrl: railSearchLink(a.city, b.city),
      };
    }
    return {
      from, to, mode: "flight", date, source: "estimate",
      label: `Short flight ${a.city} → ${b.city}`,
      price: convert(oneWayEconomyEur(a, b) * n * 1.1, c),
      minutes: Math.round((km / 750) * 60 + 150),
      bookingUrl: flightSearchLink([{ from: a.airportCode ?? a.code, to: b.airportCode ?? b.code, date }], "economy", ctx.check.adults),
    };
  },
};

export const mockActivities: ActivityProvider = {
  name: "estimate",
  async search(ctx) {
    const n = people(ctx);
    return ctx.itinerary.flatMap((stop) => {
      const d = placeOrThrow(stop.code);
      return d.sights.map<ActivityOption>((s, i) => ({
        id: `mock-${d.code}-a${i}`,
        city: d.city,
        title: s.title,
        price: convert(s.price * n, ctx.check.currency),
        durationHours: s.hours,
        leadTimeWarning: s.leadTime,
        bookingUrl: activitySearchLink(searchName(d), s.title),
        source: "estimate",
      }));
    });
  },
};
