/**
 * Stand-in providers. Prices are generated from the reference table in
 * places.ts so the whole flow works before any live API key is configured.
 * Every option carries source "estimate" so the QA reviewer and the customer
 * page can tell estimates from live quotes.
 */
import { convert } from "../currency";
import { distanceKm, findPlace, sightTags, type Place } from "../places";
import type { ActivityOption, Cabin, FlightOption, HotelOption, LegTimes } from "../types";
import { activitySearchLink, flightSearchLink, hotelSearchLink, transitLink } from "./links";
import type { ActivityProvider, FlightProvider, HotelProvider, SearchContext, TransferProvider } from "./types";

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

function legTimes(from: Place, to: Place, date: string, departMins: number, stops: number, connections: number[]): LegTimes {
  const flyMins = Math.round((distanceKm(from, to) / 820) * 60 + 40 + stops * 25);
  const arriveLocal = departMins + flyMins + connections.reduce((a, b) => a + b, 0) + (to.utc - from.utc) * 60;
  const a = clock(arriveLocal);
  return {
    date, depart: clock(departMins).hhmm, arrive: a.hhmm, arriveDayOffset: a.dayOffset, stops,
    minConnectionMinutes: connections.length ? Math.min(...connections) : undefined,
  };
}

const fmtConn = (m: number) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;

export const mockFlights: FlightProvider = {
  name: "estimate",
  async search(ctx, cabinOut, cabinBack) {
    const o = placeOrThrow(ctx.check.origin);
    const d = placeOrThrow(ctx.check.destination);
    const km = distanceKm(o, d);
    const base = oneWayEconomyEur(o, d);
    const pax = travellers(ctx);
    // Nonstop only offered on shorter routes in this estimate; long-haul usually needs a connection.
    const variants = [
      ...(km < 9500 ? [{ key: "ns", stops: 0, mult: 1.25, carrier: "Direct carrier", out: 10 * 60 + 5, back: 13 * 60 + 30, conns: [] as number[] }] : []),
      { key: "1s", stops: 1, mult: 1.0, carrier: "Hub carrier", out: 7 * 60 + 40, back: 21 * 60 + 15, conns: [160] },
      { key: "1t", stops: 1, mult: 0.93, carrier: "Hub carrier (short connection)", out: 6 * 60 + 10, back: 19 * 60 + 50, conns: [65] },
      { key: "2s", stops: 2, mult: 0.88, carrier: "Budget connection", out: 6 * 60 + 15, back: 16 * 60 + 40, conns: [105, 125] },
    ].filter((v) => ctx.maxStops === undefined || v.stops <= ctx.maxStops);
    const link = flightSearchLink(o.code, d.code, ctx.check.departDate, ctx.returnDate, cabinOut, ctx.check.adults);
    return variants.map<FlightOption>((v) => {
      const out = base * CABIN_MULT[cabinOut] * v.mult;
      const back = base * CABIN_MULT[cabinBack] * v.mult;
      const premium = cabinOut !== "economy" || cabinBack !== "economy";
      const stopTxt = v.stops === 0 ? "nonstop" : `${v.stops} stop${v.stops > 1 ? "s" : ""}, ${v.conns.map(fmtConn).join(" + ")} connection${v.conns.length > 1 ? "s" : ""}`;
      return {
        id: `mock-${cabinOut}-${cabinBack}-${v.key}`,
        carrier: v.carrier,
        outbound: `${o.city} → ${d.city}, ${stopTxt}`,
        inbound: `${d.city} → ${o.city}, ${stopTxt}`,
        outTimes: legTimes(o, d, ctx.check.departDate, v.out, v.stops, v.conns),
        backTimes: legTimes(d, o, ctx.returnDate, v.back, v.stops, v.conns),
        cabinOut,
        cabinBack,
        stops: v.stops,
        bagsIncluded: premium ? 1 : 0,
        bagFeeEach: convert(v.stops === 0 ? 70 : 60, ctx.check.currency),
        refundable: false,
        price: convert((out + back) * pax, ctx.check.currency),
        bookingUrl: link,
        source: "estimate",
      };
    });
  },
};

export const mockHotels: HotelProvider = {
  name: "estimate",
  async search(ctx, stars) {
    const d = placeOrThrow(ctx.check.destination);
    const mult = STAR_MULT[stars] ?? 1;
    const areas = [
      { area: "central, walkable to main sights", f: 1.15 },
      { area: "next to a rail/metro hub", f: 1.0 },
    ];
    const anchor = mainAttraction(d, ctx.check.holidayTypes);
    return areas.map<HotelOption>((a, i) => ({
      id: `mock-h${stars}-${i}`,
      name: `${stars}-star hotel`,
      stars,
      area: a.area,
      proximity: i === 0 ? `about 10 minutes' walk to ${anchor}` : `about 20 minutes by metro to ${anchor}`,
      nightly: convert(d.hotel3Star * mult * a.f, ctx.check.currency),
      taxesPerNight: convert(d.touristTaxPerNight, ctx.check.currency),
      nights: ctx.nights,
      rooms: ctx.check.rooms,
      bookingUrl: hotelSearchLink(d.city, ctx.check.departDate, ctx.returnDate, ctx.check.adults, ctx.check.rooms, stars),
      source: "estimate",
    }));
  },
};

export const mockTransfers: TransferProvider = {
  name: "estimate",
  async search(ctx) {
    const d = placeOrThrow(ctx.check.destination);
    const people = ctx.check.adults + ctx.check.childAges.length;
    const days = ctx.check.days;
    const c = ctx.check.currency;
    return [
      {
        id: "mock-public",
        label: `Airport rail/bus return + local transit card (${days} days)`,
        price: convert(d.airportTransferPublic * people + d.transitPerDay * days * people, c),
        minutes: 60,
        bookingUrl: transitLink(`${d.city} airport`, `${d.city} city centre`),
        source: "estimate",
      },
      {
        id: "mock-self",
        label: `You arrange transport as needed (allowance for airport trips and ${days} days of local travel)`,
        price: convert(d.airportTransferPublic * people + d.transitPerDay * days * people, c),
        minutes: 60,
        source: "estimate",
      },
      {
        id: "mock-private",
        label: `Private airport transfer return + local transit card (${days} days)`,
        price: convert(d.airportTransferPrivate * Math.ceil(people / 3) + d.transitPerDay * days * people, c),
        minutes: 45,
        bookingUrl: transitLink(`${d.city} airport`, `${d.city} city centre`),
        source: "estimate",
      },
    ];
  },
};

/** The sight a hotel's location is measured against: best match for the holiday type. */
export function mainAttraction(d: Place, types: string[] = []): string {
  // Landmarks only: day trips, tours and cruises aren't somewhere you stay near.
  const landmarks = d.sights.filter((s) => !/tour|trip|cruise|safari|show|dinner/i.test(s.title));
  const match = landmarks.find((s) => sightTags(s.title).some((t) => types.includes(t)));
  return (match ?? landmarks[0])?.title ?? `${d.city} centre`;
}

export const mockActivities: ActivityProvider = {
  name: "estimate",
  async search(ctx) {
    const d = placeOrThrow(ctx.check.destination);
    const people = ctx.check.adults + ctx.check.childAges.length;
    return d.sights.map<ActivityOption>((s, i) => ({
      id: `mock-a${i}`,
      title: s.title,
      price: convert(s.price * people, ctx.check.currency),
      durationHours: s.hours,
      leadTimeWarning: s.leadTime,
      bookingUrl: activitySearchLink(d.city, s.title),
      source: "estimate",
    }));
  },
};
