/**
 * Duffel flight search (https://duffel.com/docs/api). Used for live prices
 * and to name the exact flights (airline, flight number, operating airline)
 * in the paid Blueprint. The customer books on the link from flight-links.ts.
 * Booking with us (duffel-orders.ts) is being tested and is off by default.
 *
 * Request shape and the v2 header were confirmed with a test token
 * (2026-12-22). Test tokens return offers with live_mode false, including
 * Duffel's fictional "Duffel Airways" (IATA ZZ): we drop ZZ, except while
 * testing bookings, for which Duffel recommends it. We mark
 * test-mode fares with source "duffel-test" so they are never shown
 * as a live, bookable price.
 */
import { bankRates, convert } from "../currency";
import type { Cabin, FlightLeg, FlightOption, FlightSegment, LegTimes } from "../types";
import { countSearch } from "../duffel-usage";
import { bookingOn } from "../flight-gate";
import { findPlace } from "../world";
import { duffelFetch } from "./duffel-api";
import type { FlightProvider, SearchContext, Slice } from "./types";

/** Rough EUR value of one unit, for when the European Central Bank's rate isn't there yet. */
const TO_EUR: Record<string, number> = { EUR: 1, USD: 0.92, GBP: 1.17, ZAR: 0.05, AUD: 0.61, BRL: 0.165 };

interface DuffelCarrier { name: string; iata_code?: string; conditions_of_carriage_url?: string | null }
interface DuffelSegment {
  marketing_carrier?: DuffelCarrier;
  marketing_carrier_flight_number?: string;
  operating_carrier?: DuffelCarrier;
  origin: { iata_code: string };
  destination: { iata_code: string };
  departing_at: string; // local time at origin, e.g. "2027-04-12T07:40:00"
  arriving_at: string; // local time at destination
}
/** What a change or refund costs. Duffel leaves it out when the airline doesn't say. */
interface Condition { allowed?: boolean; penalty_amount?: string | null; penalty_currency?: string | null }
export interface DuffelOffer {
  id: string;
  total_amount: string;
  total_currency: string;
  owner: DuffelCarrier;
  live_mode?: boolean;
  conditions?: { refund_before_departure?: Condition | null; change_before_departure?: Condition | null };
  expires_at?: string;
  passenger_identity_documents_required?: boolean;
  slices: Array<{ segments: DuffelSegment[] }>;
  passengers?: Array<{ id?: string; type?: string; age?: number | null; baggages?: Array<{ type: string; quantity: number }> }>;
}

async function offerRequest(ctx: SearchContext, slices: Array<{ origin: string; destination: string; departure_date: string }>, cabin: Cabin): Promise<DuffelOffer[]> {
  const passengers = [
    ...Array.from({ length: ctx.check.adults }, () => ({ type: "adult" })),
    ...ctx.check.childAges.map((age) => ({ age })),
  ];
  await countSearch(Boolean(ctx.paid));
  const res = await duffelFetch("POST", "/air/offer_requests?return_offers=true",
    { slices, passengers, cabin_class: cabin, ...(ctx.maxStops !== undefined ? { max_connections: ctx.maxStops } : {}) });
  if (!res.ok) throw new Error(`Duffel ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { data: { offers: DuffelOffer[] } };
  // "ZZ" is Duffel Airways, a fictional airline that only exists in test mode.
  return (json.data.offers ?? []).filter((o) => o.owner.iata_code !== "ZZ" || bookingOn());
}

/** Null for a currency we have no rate for. */
export function inEuro(amount: number, currency: string): number | null {
  const perEuro = bankRates()[currency];
  const rate = currency !== "EUR" && perEuro ? 1 / perEuro : TO_EUR[currency];
  return rate ? amount * rate : null;
}

function priceIn(offer: DuffelOffer, ctx: SearchContext): number | null {
  const eur = inEuro(Number(offer.total_amount), offer.total_currency);
  return eur === null ? null : convert(eur, ctx.check.currency);
}

function describe(slice: { segments: DuffelSegment[] }) {
  const codes = [slice.segments[0].origin.iata_code, ...slice.segments.map((s) => s.destination.iata_code)];
  const stops = slice.segments.length - 1;
  return { text: `${codes.join(" → ")}, ${stops === 0 ? "nonstop" : `${stops} stop${stops > 1 ? "s" : ""}`}`, stops };
}

/** Where a trip from a smaller city connects in the traveller's own country, on the way out or back. */
function homeConnection(slice: { segments: DuffelSegment[] }, s: Slice, home: string): { via?: string } {
  if (slice.segments.length < 2) return {};
  const code = s.from === home ? slice.segments[0].destination.iata_code : s.to === home ? slice.segments[slice.segments.length - 1].origin.iata_code : "";
  const place = findPlace(code);
  return place && place.country === findPlace(home)?.country ? { via: place.code } : {};
}

const asUtc = (local: string) => Date.parse(`${local.slice(0, 19)}Z`);

/** Times for one slice. Connection times compare two local times at the same airport. */
function times(slice: { segments: DuffelSegment[] }): LegTimes {
  const segs = slice.segments;
  const first = segs[0];
  const last = segs[segs.length - 1];
  const conns = segs.slice(1).map((s, i) => Math.round((asUtc(s.departing_at) - asUtc(segs[i].arriving_at)) / 60000));
  const dayOffset = Math.round((asUtc(last.arriving_at.slice(0, 10) + "T00:00:00") - asUtc(first.departing_at.slice(0, 10) + "T00:00:00")) / 86400000);
  return {
    date: first.departing_at.slice(0, 10),
    depart: first.departing_at.slice(11, 16),
    arrive: last.arriving_at.slice(11, 16),
    arriveDayOffset: dayOffset,
    stops: segs.length - 1,
    minConnectionMinutes: conns.length ? Math.min(...conns) : undefined,
  };
}

/** The named flights on a slice: airline, flight number, and who operates it. */
export function segmentsOf(slice: { segments: DuffelSegment[] }, fallbackAirline: DuffelCarrier): FlightSegment[] {
  return slice.segments.map((s) => {
    const m = s.marketing_carrier ?? fallbackAirline;
    const code = m.iata_code ?? "";
    const op = s.operating_carrier;
    return {
      airline: m.name,
      airlineCode: code,
      flightNumber: `${code} ${s.marketing_carrier_flight_number ?? ""}`.trim(),
      ...(op && op.name !== m.name ? { operatedBy: op.name } : {}),
      from: s.origin.iata_code,
      to: s.destination.iata_code,
      departAt: s.departing_at.slice(0, 16),
      arriveAt: s.arriving_at.slice(0, 16),
    };
  });
}

/** Airlines on an offer, in flying order, e.g. "TAP Air Portugal / Lufthansa". */
const airlinesOf = (offers: DuffelOffer[]) =>
  [...new Set(offers.flatMap((o) => o.slices.flatMap((sl) => sl.segments.map((s) => (s.marketing_carrier ?? o.owner).name))))].join(" / ");

/** "duffel" only when every offer used is a live-mode offer. */
const sourceOf = (offers: DuffelOffer[]) => (offers.every((o) => o.live_mode === true) ? "duffel" : "duffel-test");

export function checkedBags(offer: DuffelOffer) {
  const b = offer.passengers?.[0]?.baggages?.find((x) => x.type === "checked");
  return b?.quantity ?? 0;
}

const flightKey = (flights: FlightSegment[] = []) => flights.map((f) => `${f.flightNumber}@${f.departAt}`).join("+");

/**
 * The cheapest offer today for exactly these flights on one ticket, with the bags the traveller asked for, or null
 * when they are no longer on offer. Looks at every offer, because a dearer one drops out of the search above.
 */
export async function findOffer(ctx: SearchContext, legs: FlightLeg[], bagFeeEach: number): Promise<{ offer: DuffelOffer; price: number } | null> {
  const people = ctx.check.adults + ctx.check.childAges.length;
  const offers = await offerRequest(ctx, legs.map((l) => ({ origin: l.from, destination: l.to, departure_date: l.times.date })), legs[0].cabin);
  return offers
    .filter((o) => o.slices.length === legs.length && o.slices.every((sl, i) => flightKey(segmentsOf(sl, o.owner)) === flightKey(legs[i].flights)))
    .flatMap((offer) => {
      const price = priceIn(offer, ctx);
      return price === null ? [] : [{ offer, price: price + Math.max(0, (ctx.bags ?? 1) - checkedBags(offer)) * people * legs.length * bagFeeEach }];
    })
    .reduce<{ offer: DuffelOffer; price: number } | null>((best, x) => (best && best.price <= x.price ? best : x), null);
}

/** Today's price of exactly these flights in the same cabins. Null when they are no longer on offer. */
export async function repriceFlight(ctx: SearchContext, was: FlightOption): Promise<number | null> {
  const cheapest = async (legs: FlightLeg[]) => (await findOffer(ctx, legs, was.bagFeeEach))?.price ?? null;
  if (was.legs.every((l) => l.cabin === was.legs[0].cabin)) return cheapest(was.legs);
  const each = await Promise.all(was.legs.map((l) => cheapest([l]))); // mixed cabins are separate tickets
  return each.reduce<number | null>((s, n) => (s === null || n === null ? null : s + n), 0);
}

export const duffelFlights: FlightProvider = {
  name: "duffel",
  async search(ctx, slices) {
    const bagFee = convert(60, ctx.check.currency); // estimate; real fee is shown at airline checkout
    const req = (list: Slice[]) => list.map((s) => ({ origin: s.from, destination: s.to, departure_date: s.date }));
    const leg = (o: DuffelOffer, sl: { segments: DuffelSegment[] }, s: Slice, extra = ""): FlightLeg => ({
      from: s.from, to: s.to, cabin: s.cabin, summary: `${describe(sl).text}${extra}`, times: times(sl),
      ...homeConnection(sl, s, ctx.check.origin),
      flights: segmentsOf(sl, o.owner),
    });

    // One request when every leg is in the same cabin (Duffel takes one cabin per request).
    if (slices.every((s) => s.cabin === slices[0].cabin)) {
      const offers = await offerRequest(ctx, req(slices), slices[0].cabin);
      return offers
        .map((o): FlightOption | null => {
          const price = priceIn(o, ctx);
          if (price === null || o.slices.length !== slices.length) return null;
          const legs = o.slices.map((sl, i) => leg(o, sl, slices[i]));
          return {
            id: o.id, carrier: airlinesOf([o]), legs,
            cabinOut: slices[0].cabin, cabinBack: slices[slices.length - 1].cabin,
            stops: Math.max(...legs.map((l) => l.times.stops)),
            bagsIncluded: checkedBags(o), bagFeeEach: bagFee,
            refundable: Boolean(o.conditions?.refund_before_departure?.allowed),
            price, source: sourceOf([o]),
          };
        })
        .filter((x): x is FlightOption => x !== null)
        .sort((a, b) => a.price - b.price)
        .slice(0, 8);
    }

    // Mixed cabins: one-way searches per leg, combined as separate tickets.
    const perLeg = await Promise.all(slices.map((s) => offerRequest(ctx, req([s]), s.cabin)));
    const ranked = perLeg.map((list) =>
      list.map((o) => ({ o, p: priceIn(o, ctx) })).filter((x) => x.p !== null).sort((a, b) => a.p! - b.p!).slice(0, 3));
    if (ranked.some((r) => !r.length)) return [];
    const result: FlightOption[] = [];
    for (let k = 0; k < 3; k++) {
      const pick = ranked.map((r) => r[Math.min(k, r.length - 1)]);
      const legs = pick.map((x, i) => leg(x.o, x.o.slices[0], slices[i], " (separate ticket)"));
      result.push({
        id: pick.map((x) => x.o.id).join("+"), carrier: airlinesOf(pick.map((x) => x.o)), legs,
        cabinOut: slices[0].cabin, cabinBack: slices[slices.length - 1].cabin,
        stops: Math.max(...legs.map((l) => l.times.stops)),
        bagsIncluded: Math.min(...pick.map((x) => checkedBags(x.o))), bagFeeEach: bagFee,
        refundable: false, price: pick.reduce((a, x) => a + x.p!, 0), source: sourceOf(pick.map((x) => x.o)),
      });
    }
    return result;
  },
};
