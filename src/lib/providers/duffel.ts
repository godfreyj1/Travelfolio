/**
 * Duffel flight search (https://duffel.com/docs/api). Used only for live
 * prices: we never book through Duffel, because a Duffel order is paid from
 * our own balance, which would mean holding customer travel funds. The
 * customer books via the public search link instead.
 *
 * NOT YET TESTED against a live key. Check the request shape and the
 * Duffel-Version header against the current Duffel docs when the key arrives.
 */
import { convert } from "../currency";
import type { Cabin, FlightOption, LegTimes } from "../types";
import { flightSearchLink } from "./links";
import type { FlightProvider, SearchContext } from "./types";

const API = "https://api.duffel.com";

// Rough EUR rates for non-EUR quotes; replace with a live FX feed.
const TO_EUR: Record<string, number> = { EUR: 1, USD: 0.92, GBP: 1.17, ZAR: 0.05 };

interface DuffelSegment {
  origin: { iata_code: string };
  destination: { iata_code: string };
  departing_at: string; // local time at origin, e.g. "2027-04-12T07:40:00"
  arriving_at: string; // local time at destination
}
interface DuffelOffer {
  id: string;
  total_amount: string;
  total_currency: string;
  owner: { name: string };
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
  return json.data.offers ?? [];
}

function priceIn(offer: DuffelOffer, ctx: SearchContext): number | null {
  const rate = TO_EUR[offer.total_currency];
  if (!rate) return null;
  return convert(Number(offer.total_amount) * rate, ctx.check.currency);
}

function describe(slice: { segments: DuffelSegment[] }) {
  const codes = [slice.segments[0].origin.iata_code, ...slice.segments.map((s) => s.destination.iata_code)];
  const stops = slice.segments.length - 1;
  return { text: `${codes.join(" → ")}, ${stops === 0 ? "nonstop" : `${stops} stop${stops > 1 ? "s" : ""}`}`, stops };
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

function checkedBags(offer: DuffelOffer) {
  const b = offer.passengers?.[0]?.baggages?.find((x) => x.type === "checked");
  return b?.quantity ?? 0;
}

export const duffelFlights: FlightProvider = {
  name: "duffel",
  async search(ctx, cabinOut, cabinBack) {
    const { origin, destination, departDate } = ctx.check;
    const link = flightSearchLink(origin, destination, departDate, ctx.returnDate, cabinOut, ctx.check.adults);
    const bagFee = convert(60, ctx.check.currency); // estimate; real fee is shown at airline checkout

    if (cabinOut === cabinBack) {
      const offers = await offerRequest(ctx, [
        { origin, destination, departure_date: departDate },
        { origin: destination, destination: origin, departure_date: ctx.returnDate },
      ], cabinOut);
      return offers
        .map((o): FlightOption | null => {
          const price = priceIn(o, ctx);
          if (price === null || o.slices.length < 2) return null;
          const out = describe(o.slices[0]);
          const back = describe(o.slices[1]);
          return {
            id: o.id, carrier: o.owner.name, outbound: out.text, inbound: back.text,
            outTimes: times(o.slices[0]), backTimes: times(o.slices[1]),
            cabinOut, cabinBack, stops: Math.max(out.stops, back.stops),
            bagsIncluded: checkedBags(o), bagFeeEach: bagFee,
            refundable: Boolean(o.conditions?.refund_before_departure?.allowed),
            price, bookingUrl: link, source: "duffel",
          };
        })
        .filter((x): x is FlightOption => x !== null)
        .sort((a, b) => a.price - b.price)
        .slice(0, 8);
    }

    // Split cabin: two one-way searches, pair the cheapest of each.
    const [outs, backs] = await Promise.all([
      offerRequest(ctx, [{ origin, destination, departure_date: departDate }], cabinOut),
      offerRequest(ctx, [{ origin: destination, destination: origin, departure_date: ctx.returnDate }], cabinBack),
    ]);
    const cheapest = (list: DuffelOffer[]) =>
      list.map((o) => ({ o, p: priceIn(o, ctx) })).filter((x) => x.p !== null).sort((a, b) => a.p! - b.p!).slice(0, 3);
    const result: FlightOption[] = [];
    for (const a of cheapest(outs)) for (const b of cheapest(backs)) {
      const out = describe(a.o.slices[0]);
      const back = describe(b.o.slices[0]);
      result.push({
        id: `${a.o.id}+${b.o.id}`, carrier: `${a.o.owner.name} / ${b.o.owner.name}`,
        outbound: `${out.text} (separate ticket)`, inbound: `${back.text} (separate ticket)`,
        outTimes: times(a.o.slices[0]), backTimes: times(b.o.slices[0]),
        cabinOut, cabinBack, stops: Math.max(out.stops, back.stops),
        bagsIncluded: Math.min(checkedBags(a.o), checkedBags(b.o)), bagFeeEach: bagFee,
        refundable: false, price: a.p! + b.p!, bookingUrl: link, source: "duffel",
      });
    }
    return result.sort((x, y) => x.price - y.price);
  },
};
