/**
 * Ignav flight search (https://ignav.com/docs): live prices, named flights and links to the
 * airline's own site. The traveller books and pays there; we never do.
 *
 * Off unless FLIGHT_SUPPLIER=ignav and IGNAV_API_KEY are both set. What must be settled before
 * switching it on is in docs/FLIGHT-DATA.md.
 *
 * Checked in Ignav's public playground on 2 January 2027, for all four of our markets: the price
 * is for the whole party, "bags" are per traveller, and city codes such as TYO work. Ignav bills
 * each successful search and each booking-link lookup as one request.
 */
import { bankRates, convert } from "../currency";
import { mutateJson, readJson } from "../jsonfile";
import type { BudgetCheckInput, Cabin, Currency, FlightLeg, FlightOption, FlightSegment, FlightTicket, PlanOption } from "../types";
import { flightKey, legOf } from "./flight-legs";
import { flightLinks } from "./flight-links";
import type { FlightProvider, SearchContext, Slice } from "./types";

const API = "https://ignav.com/api/fares";
const MAX_LEGS = 4; // in one search
const MIN_CONNECTION = 90; // the solver's own rule; applied here too, so that the few we keep are usable
const KEEP = 12;
const MARKET: Record<Currency, string> = { EUR: "PT", ZAR: "ZA", AUD: "AU", BRL: "BR" };

export const ignavOn = () => process.env.FLIGHT_SUPPLIER?.trim().toLowerCase() === "ignav" && Boolean(process.env.IGNAV_API_KEY?.trim());

interface Price { amount: number; currency: string; status: string }
interface IgnavSegment {
  marketing_carrier_code: string | null;
  marketing_carrier_name: string | null;
  flight_number: string | null;
  operating_carrier_name: string | null;
  departure_airport: string;
  departure_time_local: string;
  arrival_airport: string;
  arrival_time_local: string;
  cabin_class?: string;
}
export interface IgnavItinerary {
  ignav_id: string;
  price: Price;
  bags?: { carry_on?: number; checked?: number };
  legs: Array<{ carrier?: string | null; segments: IgnavSegment[] }>;
}
export interface IgnavBooking {
  booking_options: Array<{ leg_indexes: number[]; links: Array<{ provider_name: string; provider_type?: string; specificity?: string; url: string }> }>;
}

// --- Usage ---

const USAGE = "ignav-usage.json";
const month = () => new Date().toISOString().slice(0, 7);

/** Requests this calendar month after which free checks use our own estimates. Paid Blueprints always go on. */
export function freeLimit(): number {
  const n = Number(process.env.IGNAV_FREE_LIMIT || NaN);
  return Number.isFinite(n) && n >= 0 ? n : 5000;
}
export const ignavUsed = async () => (await readJson<Record<string, number>>(USAGE, {}))[month()] ?? 0;

// --- Requests ---

async function call<T>(path: string, body: unknown): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${API}/${path}`, {
      method: "POST",
      headers: { "X-Api-Key": process.env.IGNAV_API_KEY!.trim(), "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25_000),
    });
    if (res.ok) {
      // A counter that can't be saved must not cost the customer their flights.
      await mutateJson<Record<string, number>, void>(USAGE, {}, (u) => void (u[month()] = (u[month()] ?? 0) + 1)).catch((e) => console.error("[ignav] usage not saved", e));
      return (await res.json()) as T;
    }
    const text = (await res.text()).slice(0, 300);
    const busy = res.status === 503 || (res.status === 424 && text.includes("unable_to_complete_request"));
    if (!busy || attempt > 1) throw new Error(`Ignav ${res.status}: ${text}`);
    await new Promise((r) => setTimeout(r, 1500));
  }
}

/** Ignav counts anyone from 12 as an adult. Under 2 sits on a lap, one per adult. */
export function travellers(check: Pick<BudgetCheckInput, "adults" | "childAges">) {
  const adults = check.adults + check.childAges.filter((a) => a >= 12).length;
  const babies = check.childAges.filter((a) => a < 2).length;
  const onLap = Math.min(babies, adults);
  return { adults, children: check.childAges.filter((a) => a >= 2 && a < 12).length, infants_on_lap: onLap, infants_in_seat: babies - onLap };
}

async function searchFares(ctx: SearchContext, slices: Array<Pick<Slice, "from" | "to" | "date">>, cabin: Cabin, airlines?: string[]): Promise<IgnavItinerary[]> {
  const r = await call<{ itineraries?: IgnavItinerary[] }>("search", {
    legs: slices.map((s) => ({ origin: s.from, destination: s.to, departure_date: s.date })),
    ...travellers(ctx.check), cabin_class: cabin, market: MARKET[ctx.check.currency],
    ...(ctx.maxStops !== undefined ? { max_stops: ctx.maxStops } : {}),
    ...(airlines?.length ? { airlines_include: airlines } : {}),
    // Connections between airlines may be separate tickets, which leave the traveller stranded after a delay. Ignav doesn't say which are.
    allow_mixed_carriers: false,
  });
  return (r.itineraries ?? []).filter((i) =>
    i.price?.status === "verified" && i.price.amount > 0 && i.legs.length === slices.length &&
    i.legs.every((l) => l.segments.length && l.segments.every((s) => s.marketing_carrier_code && s.flight_number)));
}

// --- From their answer to ours ---

function flightsOf(leg: IgnavItinerary["legs"][number]): FlightSegment[] {
  return leg.segments.map((s) => {
    const airline = s.marketing_carrier_name ?? leg.carrier ?? s.marketing_carrier_code!;
    return {
      airline, airlineCode: s.marketing_carrier_code!, flightNumber: `${s.marketing_carrier_code} ${s.flight_number}`,
      ...(s.operating_carrier_name && s.operating_carrier_name !== airline ? { operatedBy: s.operating_carrier_name } : {}),
      from: s.departure_airport, to: s.arrival_airport,
      departAt: s.departure_time_local.slice(0, 16), arriveAt: s.arrival_time_local.slice(0, 16),
    };
  });
}

function priceIn(p: Price, currency: Currency): number | null {
  if (p.currency === currency) return Math.round(p.amount);
  const perEuro = p.currency === "EUR" ? 1 : bankRates()[p.currency];
  return perEuro ? convert(p.amount / perEuro, currency) : null;
}

/** One option from one fare, or from one fare per leg when each leg is a ticket of its own. */
function toOption(fares: IgnavItinerary[], slices: Slice[], ctx: SearchContext): FlightOption | null {
  const prices = fares.map((f) => priceIn(f.price, ctx.check.currency));
  if (prices.some((p) => p === null)) return null;
  const apart = fares.length > 1;
  const legs = fares.flatMap((f) => f.legs).map((l, i) => legOf(flightsOf(l), slices[i], ctx.check.origin, apart ? " (separate ticket)" : ""));
  return {
    id: fares.map((f) => f.ignav_id).join("+"),
    carrier: [...new Set(legs.flatMap((l) => l.flights!.map((f) => f.airline)))].join(" / "),
    legs, cabinOut: slices[0].cabin, cabinBack: slices[slices.length - 1].cabin,
    stops: Math.max(...legs.map((l) => l.times.stops)),
    bagsIncluded: Math.min(...fares.map((f) => f.bags?.checked ?? 0)), // not stated: we count a bag fee
    bagFeeEach: convert(60, ctx.check.currency), // estimate; the real fee is shown at airline checkout
    refundable: false, // not stated
    price: prices.reduce<number>((s, p) => s + p!, 0), source: "ignav", ...(apart ? { separate: true } : {}),
  };
}

const usable = (o: FlightOption | null): o is FlightOption => o !== null && o.legs.every((l) => (l.times.minConnectionMinutes ?? MIN_CONNECTION) >= MIN_CONNECTION);
const inOneSearch = (slices: Array<{ cabin: Cabin }>) => slices.length <= MAX_LEGS && slices.every((s) => s.cabin === slices[0].cabin);

export const ignavFlights: FlightProvider = {
  name: "ignav",
  async search(ctx, slices) {
    if (!ctx.paid && (await ignavUsed()) >= freeLimit()) return []; // our own estimate is shown instead
    if (inOneSearch(slices)) {
      return (await searchFares(ctx, slices, slices[0].cabin)).map((i) => toOption([i], slices, ctx)).filter(usable).sort((a, b) => a.price - b.price).slice(0, KEEP);
    }
    // A search takes one cabin and four legs. Otherwise each leg is its own ticket.
    const perLeg = await Promise.all(slices.map(async (s) =>
      (await searchFares(ctx, [s], s.cabin)).filter((i) => usable(toOption([i], [s], ctx))).sort((a, b) => a.price.amount - b.price.amount).slice(0, 3)));
    if (perLeg.some((l) => !l.length)) return [];
    return [0, 1, 2].map((k) => toOption(perLeg.map((l) => l[Math.min(k, l.length - 1)]), slices, ctx)).filter((o) => o !== null);
  },
};

// --- Links ---

/** The airline's link for every ticket, or null unless they cover each leg exactly once. */
export function ticketsFrom(answers: IgnavBooking[], legCount: number): FlightTicket[] | null {
  const tickets: FlightTicket[] = [];
  answers.forEach((a, first) => {
    for (const o of a.booking_options) {
      const own = o.links.filter((l) => l.provider_type !== "third_party" && /^https:\/\//i.test(l.url));
      const link = own.find((l) => l.specificity === "exact_flight") ?? own[0];
      if (link) tickets.push({ legs: o.leg_indexes.map((i) => i + (answers.length > 1 ? first : 0)), seller: link.provider_name, url: link.url });
    }
  });
  const covered = tickets.flatMap((t) => t.legs).sort((a, b) => a - b);
  return covered.length === legCount && covered.every((n, i) => n === i) ? tickets : null;
}

/** Adds the airline's own links to a paid plan. A flight without them keeps its Google Flights search. */
export async function withTickets(check: BudgetCheckInput, options: PlanOption[]): Promise<PlanOption[]> {
  if (!ignavOn()) return options;
  const ids = [...new Set(options.filter((o) => o.flight.source === "ignav").map((o) => o.flight.id))];
  const found = new Map(await Promise.all(ids.map(async (id) => {
    const legs = options.find((o) => o.flight.id === id)!.flight.legs.length;
    try {
      const answers = await Promise.all(id.split("+").map((ignav_id) => call<IgnavBooking>("booking-links", { ignav_id })));
      return [id, ticketsFrom(answers, legs)] as const;
    } catch (e) {
      console.error("[ignav] no booking link", e);
      return [id, null] as const;
    }
  })));
  return options.map((o) => {
    const tickets = o.flight.source === "ignav" && found.get(o.flight.id);
    if (!tickets) return o;
    const flight = { ...o.flight, tickets };
    return { ...o, flight, lines: o.lines.map((l) => (l.category === "flights" ? { ...l, url: flightLinks(check, flight)[0].url } : l)) };
  });
}

/** Today's price of exactly these flights, with the bags the traveller asked for. Null when Ignav no longer lists them. */
export async function repriceIgnav(ctx: SearchContext, was: FlightOption): Promise<number | null> {
  const people = ctx.check.adults + ctx.check.childAges.length;
  const cheapest = async (legs: FlightLeg[]): Promise<number | null> => {
    const airlines = [...new Set(legs.flatMap((l) => l.flights ?? []).map((f) => f.airlineCode))];
    const fares = await searchFares(ctx, legs.map((l) => ({ from: l.from, to: l.to, date: l.times.date })), legs[0].cabin, airlines);
    const prices = fares
      .filter((f) => f.legs.every((l, i) => flightKey(flightsOf(l)) === flightKey(legs[i].flights)))
      .flatMap((f) => {
        const price = priceIn(f.price, ctx.check.currency);
        return price === null ? [] : [price + Math.max(0, (ctx.bags ?? 1) - (f.bags?.checked ?? 0)) * people * legs.length * was.bagFeeEach];
      });
    return prices.length ? Math.min(...prices) : null;
  };
  if (!was.separate) return cheapest(was.legs);
  const each = await Promise.all(was.legs.map((l) => cheapest([l])));
  return each.reduce<number | null>((s, n) => (s === null || n === null ? null : s + n), 0);
}
