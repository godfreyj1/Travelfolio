/**
 * Stand-in providers. Prices are generated from the reference table in
 * places.ts so the whole flow works before any live API key is configured.
 * Every option carries source "estimate" so the QA reviewer and the customer
 * page can tell estimates from live quotes.
 */
import { convert } from "../currency";
import { distanceKm, findPlace, type Place } from "../places";
import type { ActivityOption, Cabin, FlightOption, HotelOption } from "../types";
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

export const mockFlights: FlightProvider = {
  name: "estimate",
  async search(ctx, cabinOut, cabinBack) {
    const o = placeOrThrow(ctx.check.origin);
    const d = placeOrThrow(ctx.check.destination);
    const base = oneWayEconomyEur(o, d);
    const pax = travellers(ctx);
    const variants = [
      { stops: 0, mult: 1.25, carrier: "Direct carrier" },
      { stops: 1, mult: 1.0, carrier: "Hub carrier" },
      { stops: 2, mult: 0.88, carrier: "Budget connection" },
    ].filter((v) => ctx.maxStops === undefined || v.stops <= ctx.maxStops);
    const link = flightSearchLink(o.code, d.code, ctx.check.departDate, ctx.returnDate, cabinOut, ctx.check.adults);
    return variants.map<FlightOption>((v) => {
      const out = base * CABIN_MULT[cabinOut] * v.mult;
      const back = base * CABIN_MULT[cabinBack] * v.mult;
      const premium = cabinOut !== "economy" || cabinBack !== "economy";
      const stopTxt = v.stops === 0 ? "nonstop" : `${v.stops} stop${v.stops > 1 ? "s" : ""}, ~2h40 layover`;
      return {
        id: `mock-${cabinOut}-${cabinBack}-${v.stops}`,
        carrier: v.carrier,
        outbound: `${o.city} → ${d.city}, ${stopTxt}`,
        inbound: `${d.city} → ${o.city}, ${stopTxt}`,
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
    return areas.map<HotelOption>((a, i) => ({
      id: `mock-h${stars}-${i}`,
      name: `${stars}-star hotel`,
      stars,
      area: a.area,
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
