/**
 * Duffel flight search (https://duffel.com/docs/api). Used for live prices
 * and to name the exact flights (airline, flight number, operating airline)
 * in the paid Blueprint. Not used for booking: we never book through Duffel, because a Duffel order is paid from
 * our own balance, which would mean holding customer travel funds. The
 * customer books on the link from flight-links.ts instead.
 *
 * Request shape and the v2 header were confirmed with a test token
 * (2026-12-22). Test tokens return offers with live_mode false, including
 * Duffel's fictional "Duffel Airways" (IATA ZZ): we drop ZZ always, and mark
 * other test-mode fares with source "duffel-test" so they are never shown
 * as a live, bookable price.
 */
import { bankRates, convert } from "../currency";
import type { Cabin, FlightLeg, FlightOption, FlightSegment } from "../types";
import { flightKey, legOf } from "./flight-legs";
import type { FlightProvider, SearchContext, Slice } from "./types";

const API = "https://api.duffel.com";

/** Rough EUR value of one unit, for when the European Central Bank's rate isn't there yet. */
const TO_EUR: Record<string, number> = { EUR: 1, USD: 0.92, GBP: 1.17, ZAR: 0.05, AUD: 0.61, BRL: 0.165 };

interface DuffelCarrier { name: string; iata_code?: string }
interface DuffelSegment {
  marketing_carrier?: DuffelCarrier;
  marketing_carrier_flight_number?: string;
  operating_carrier?: DuffelCarrier;
  origin: { iata_code: string };
  destination: { iata_code: string };
  departing_at: string; // local time at origin, e.g. "2027-04-12T07:40:00"
  arriving_at: string; // local time at destination
}
interface DuffelOffer {
  id: string;
  total_amount: string;
  total_currency: string;
  owner: { name: string; iata_code?: string };
  live_mode?: boolean;
  conditions?: { refund_before_departure?: { allowed?: boolean } | null };
  slices: Array<{ segments: DuffelSegment[] }>;
  passengers?: Array<{ baggages?: Array<{ type: string; quantity: number }> }>;
}

async function offerRequest(ctx: SearchContext, slices: Array<{ origin: string; destination: string; departure_date: string }>, cabin: Cabin): Promise<DuffelOffer[]> {
  const passengers = [
    ...Array.from({ length: ctx.check.adults }, () => ({ type: "adult" })),
    ...ctx.check.childAges.map((age) => ({ age })),
  ];
  const res = await fetch(`${API}/air/offer_requests?return_offers=true`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.DUFFEL_ACCESS_TOKEN}`,
      "Duffel-Version": process.env.DUFFEL_VERSION ?? "v2",
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      data: { slices, passengers, cabin_class: cabin, ...(ctx.maxStops !== undefined ? { max_connections: ctx.maxStops } : {}) },
    }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`Duffel ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { data: { offers: DuffelOffer[] } };
  // "ZZ" is Duffel Airways, a fictional airline that only exists in test mode.
  return (json.data.offers ?? []).filter((o) => o.owner.iata_code !== "ZZ");
}

function priceIn(offer: DuffelOffer, ctx: SearchContext): number | null {
  const perEuro = bankRates()[offer.total_currency];
  const rate = offer.total_currency !== "EUR" && perEuro ? 1 / perEuro : TO_EUR[offer.total_currency];
  if (!rate) return null;
  return convert(Number(offer.total_amount) * rate, ctx.check.currency);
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

function checkedBags(offer: DuffelOffer) {
  const b = offer.passengers?.[0]?.baggages?.find((x) => x.type === "checked");
  return b?.quantity ?? 0;
}

/**
 * Today's price of exactly these flights in the same cabins, with the bags the traveller asked for.
 * Null when they are no longer on offer. Looks at every offer, because a dearer one drops out of the search above.
 */
export async function repriceFlight(ctx: SearchContext, was: FlightOption): Promise<number | null> {
  const people = ctx.check.adults + ctx.check.childAges.length;
  const cheapest = async (legs: FlightLeg[]): Promise<number | null> => {
    const offers = await offerRequest(ctx, legs.map((l) => ({ origin: l.from, destination: l.to, departure_date: l.times.date })), legs[0].cabin);
    const prices = offers
      .filter((o) => o.slices.length === legs.length && o.slices.every((sl, i) => flightKey(segmentsOf(sl, o.owner)) === flightKey(legs[i].flights)))
      .flatMap((o) => {
        const price = priceIn(o, ctx);
        return price === null ? [] : [price + Math.max(0, (ctx.bags ?? 1) - checkedBags(o)) * people * legs.length * was.bagFeeEach];
      });
    return prices.length ? Math.min(...prices) : null;
  };
  if (was.legs.every((l) => l.cabin === was.legs[0].cabin)) return cheapest(was.legs);
  const each = await Promise.all(was.legs.map((l) => cheapest([l]))); // mixed cabins are separate tickets
  return each.reduce<number | null>((s, n) => (s === null || n === null ? null : s + n), 0);
}

export const duffelFlights: FlightProvider = {
  name: "duffel",
  async search(ctx, slices) {
    const bagFee = convert(60, ctx.check.currency); // estimate; real fee is shown at airline checkout
    const req = (list: Slice[]) => list.map((s) => ({ origin: s.from, destination: s.to, departure_date: s.date }));
    const leg = (o: DuffelOffer, sl: { segments: DuffelSegment[] }, s: Slice, extra = "") => legOf(segmentsOf(sl, o.owner), s, ctx.check.origin, extra);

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
