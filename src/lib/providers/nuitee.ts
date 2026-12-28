/**
 * Nuitée (formerly LiteAPI) hotel search: real, named hotels with live room
 * prices. Docs: https://docs.nuitee.com (rates guide, rates JSON structure,
 * deeplinking to White Label). Endpoints and the X-API-Key header follow the
 * official liteapi-node-sdk (api.liteapi.travel/v3.0).
 *
 * We only search here; we never book through the API. The traveller books
 * the named hotel on the link we give them: the Nuitée White Label site when
 * NUITEE_WHITELABEL_URL is set, otherwise a Booking.com search for that
 * hotel by name.
 *
 * Not yet confirmed with Nuitée (written before the sandbox key existed):
 * who charges the traveller on the White Label site, the commission, and
 * whether rand is supported. We ask for EUR and convert, so ZAR support
 * doesn't matter for search.
 */
import { convert } from "../currency";
import type { HotelOption } from "../types";
import { addDays } from "../trip";
import type { Place } from "../places";
import { findPlace } from "../world";
import { bedroomsIn, unitsOf, wantsHome } from "../stay";
import { homeSearchLink, hotelSearchLink } from "./links";
import type { HotelProvider, SearchContext, StopPlan } from "./types";

const API = process.env.NUITEE_API_URL ?? "https://api.liteapi.travel/v3.0";

export interface NuiteeHotel {
  id: string;
  name: string;
  stars?: number;
  address?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
}
interface Amount { amount: number; currency: string }
export interface NuiteeRateHotel {
  hotelId: string;
  roomTypes: Array<{
    offerId: string;
    offerRetailRate?: Amount;
    rates: Array<{
      name?: string;
      maxOccupancy?: number;
      boardName?: string;
      retailRate?: { total?: Amount[]; taxesAndFees?: Array<{ included: boolean; amount: number; currency: string }> | null };
      taxesAndFees?: Array<{ included: boolean; amount: number; currency: string }> | null;
      cancellationPolicies?: { refundableTag?: string };
    }>;
  }>;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { "X-API-Key": process.env.NUITEE_API_KEY ?? "", accept: "application/json", "content-type": "application/json" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Nuitee ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as T;
}

/** Sandbox keys return test prices, which must never be shown as live. */
const sourceName = () => ((process.env.NUITEE_API_KEY ?? "").startsWith("sand") ? "nuitee-test" : "nuitee");

/** Spread the adults over the rooms; children go in the first room. */
export function occupancies(adults: number, childAges: number[], rooms: number) {
  const n = Math.max(1, Math.min(rooms, adults));
  return Array.from({ length: n }, (_, i) => ({
    adults: Math.floor(adults / n) + (i < adults % n ? 1 : 0),
    children: i === 0 ? childAges : [],
  }));
}

/** Link to book this exact hotel: the White Label hotel page, or Booking.com searched by the hotel's name. */
export function hotelLink(h: NuiteeHotel, city: string, stop: StopPlan, ctx: SearchContext) {
  const wl = process.env.NUITEE_WHITELABEL_URL?.replace(/\/$/, "");
  if (wl) {
    const occ = Buffer.from(JSON.stringify(occupancies(ctx.check.adults, ctx.check.childAges, unitsOf(ctx.check)))).toString("base64");
    const p = new URLSearchParams({ checkin: stop.checkin, checkout: stop.checkout, occupancies: occ, currency: ctx.check.currency, language: "en" });
    return `${wl}/hotels/${encodeURIComponent(h.id)}?${p.toString()}`;
  }
  if (wantsHome(ctx.check)) return homeSearchLink(`${h.name}, ${city}`, stop.checkin, stop.checkout, ctx.check.adults, ctx.check.childAges, false);
  return hotelSearchLink(`${h.name}, ${city}`, stop.checkin, stop.checkout, ctx.check.adults, ctx.check.rooms, 0);
}

const km = (a: { latitude?: number; longitude?: number }, lat: number, lon: number) => {
  if (a.latitude === undefined || a.longitude === undefined) return Infinity;
  const r = Math.PI / 180;
  const x = (a.longitude - lon) * r * Math.cos(((a.latitude + lat) / 2) * r);
  const y = (a.latitude - lat) * r;
  return Math.sqrt(x * x + y * y) * 6371;
};
const nightly = (eur: number, nights: number, ctx: SearchContext) => convert(eur / nights / unitsOf(ctx.check), ctx.check.currency);
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

function cheapestRoom(r: NuiteeRateHotel) {
  const offers = r.roomTypes.map((rt) => {
    const total = rt.offerRetailRate ?? rt.rates[0]?.retailRate?.total?.[0];
    const fees = rt.rates.flatMap((x) => x.retailRate?.taxesAndFees ?? x.taxesAndFees ?? []).filter((f) => !f.included && f.currency === "EUR");
    return total && total.currency === "EUR" ? { total: total.amount, atHotel: fees.reduce((s, f) => s + f.amount, 0), rate: rt.rates[0] } : null;
  }).filter((x): x is NonNullable<typeof x> => x !== null);
  return offers.length ? offers.reduce((a, b) => (b.total < a.total ? b : a)) : null;
}

/**
 * Turn hotels and their live prices into our two tiers: the cheapest hotel in
 * the central third (by distance from the middle of all hotels found), and the
 * cheapest hotel overall. Prices are for the whole stay and all rooms.
 */
export function toOptions(
  hotels: NuiteeHotel[], rates: NuiteeRateHotel[], stop: StopPlan, stars: number, ctx: SearchContext, city: string,
): HotelOption[] {
  const byId = new Map(hotels.map((h) => [h.id, h]));
  const priced = rates.flatMap((r) => {
    const h = byId.get(r.hotelId);
    if (!h) return [];
    const best = cheapestRoom(r);
    return best ? [{ h, ...best }] : [];
  });
  if (!priced.length) return [];
  const withPos = priced.filter((p) => Number.isFinite(km(p.h, 0, 0)));
  const midLat = withPos.length ? median(withPos.map((p) => p.h.latitude!)) : 0;
  const midLon = withPos.length ? median(withPos.map((p) => p.h.longitude!)) : 0;
  const dist = (p: (typeof priced)[number]) => km(p.h, midLat, midLon);
  const byDist = [...priced].sort((a, b) => dist(a) - dist(b));
  const central = byDist.slice(0, Math.max(1, Math.ceil(byDist.length / 3))).reduce((a, b) => (b.total < a.total ? b : a));
  const cheapest = priced.reduce((a, b) => (b.total < a.total ? b : a));
  const home = wantsHome(ctx.check);
  const perNight = (eur: number) => nightly(eur, stop.nights, ctx);

  const make = (p: (typeof priced)[number], key: string): HotelOption => {
    const d = dist(p);
    return {
      id: `nuitee-${p.h.id}`,
      tier: `${stars}-${key}`,
      city,
      checkin: stop.checkin,
      name: p.h.name,
      stars: home ? stars : p.h.stars ?? stars,
      area: p.h.address ?? city,
      proximity: home ? (Number.isFinite(d) ? `within ${Math.max(1, Math.ceil(d))} km of the middle of ${city}'s apartments and houses` : `in ${city}`)
        : Number.isFinite(d) ? `about ${d < 1 ? "under 1" : Math.round(d)} km from the middle of ${city}'s hotel district` : `in ${city}`,
      nightly: perNight(p.total),
      taxesPerNight: perNight(p.atHotel),
      nights: stop.nights,
      rooms: unitsOf(ctx.check),
      bookingUrl: hotelLink(p.h, city, stop, ctx),
      source: sourceName(),
      address: p.h.address,
      board: p.rate?.boardName,
      refundable: p.rate?.cancellationPolicies?.refundableTag === "RFN",
      ...(home ? { home: { bedrooms: ctx.check.rooms, unit: p.rate?.name, sleeps: p.rate?.maxOccupancy } } : {}),
    };
  };
  // Both tiers always exist so multi-city plans can pair the same standard across cities.
  return [make(central, "central"), make(cheapest, "rail")];
}

async function ratesFor(ctx: SearchContext, hotelIds: string[], checkin: string, checkout: string): Promise<NuiteeRateHotel[]> {
  const rates = await call<{ data?: NuiteeRateHotel[] }>("/hotels/rates", {
    method: "POST",
    body: JSON.stringify({
      hotelIds, checkin, checkout,
      currency: "EUR",
      guestNationality: findPlace(ctx.check.origin)?.country ?? "PT",
      occupancies: occupancies(ctx.check.adults, ctx.check.childAges, unitsOf(ctx.check)),
    }),
  });
  const found = rates.data ?? [];
  return wantsHome(ctx.check) ? found.map((r) => ({ ...r, roomTypes: r.roomTypes.filter((rt) => rt.rates.every((x) => fitsGroup(x, ctx))) })) : found;
}

/** One home must take the whole group and have the bedrooms asked for, as far as the supplier says. */
function fitsGroup(rate: NuiteeRateHotel["roomTypes"][number]["rates"][number], { check }: SearchContext) {
  const bedrooms = bedroomsIn(rate.name);
  return (!rate.maxOccupancy || rate.maxOccupancy >= check.adults + check.childAges.length) && (bedrooms === undefined || bedrooms >= check.rooms);
}

/**
 * Places to stay in a town, by name. Our "Algarve (Faro)" or "Madeira (Funchal)" is no town the
 * supplier knows, and some towns are spelled differently there, so those are searched around the map point.
 */
async function placesIn(place: Place, filter: Record<string, string>): Promise<NuiteeHotel[]> {
  const list = async (where: Record<string, string>) => (await call<{ data?: NuiteeHotel[] }>(`/data/hotels?${new URLSearchParams({ ...where, ...filter }).toString()}`)).data ?? [];
  const named = place.city.includes("(") ? [] : await list({ countryCode: place.country, cityName: place.city });
  return named.length ? named : list({ latitude: String(place.lat), longitude: String(place.lon), radius: "25000" });
}

/** Today's lowest price for the whole stay in this same hotel, taxes included, or null when it has no rooms left. */
export async function repriceHotel(ctx: SearchContext, h: HotelOption): Promise<number | null> {
  const id = h.id.replace(/^nuitee-/, "");
  const found = (await ratesFor(ctx, [id], h.checkin, addDays(h.checkin, h.nights))).find((r) => r.hotelId === id);
  const room = found && cheapestRoom(found);
  return room ? (nightly(room.total, h.nights, ctx) + nightly(room.atHotel, h.nights, ctx)) * h.nights * h.rooms : null;
}

/** Kinds of place let as a whole. Aparthotels, hostels and guest houses are left out. */
const HOME_KIND = /^(?!.*(aparthotel|hotel|hostel|guest)).*(apartment|villa|(holiday|vacation) (home|rental)|chalet|cottage|condo|townhouse|private home|entire home)/i;
export const homeTypeIds = (types: Array<{ id: number; name: string }>) => types.filter((t) => HOME_KIND.test(t.name)).map((t) => t.id);

/**
 * Homes rarely have stars, so the level comes from the price: the cheapest quarter found in the
 * city is level 2 and the dearest is level 5. Too few homes to compare gives none, and so the estimate.
 */
export function homesAtLevel(rates: NuiteeRateHotel[], level: number): NuiteeRateHotel[] {
  const priced = rates.flatMap((r) => { const room = cheapestRoom(r); return room ? [{ r, total: room.total + room.atHotel }] : []; }).sort((a, b) => a.total - b.total);
  if (priced.length < 4) return [];
  const at = (q: number) => Math.round((priced.length * q) / 4);
  return priced.slice(at(level - 2), at(level - 1)).map((p) => p.r);
}

/** One search serves all four levels of a stop. */
const homeSearches = new WeakMap<SearchContext, Map<string, Promise<{ homes: NuiteeHotel[]; rates: NuiteeRateHotel[] }>>>();
async function findHomes(ctx: SearchContext, stop: StopPlan, place: Place) {
  const types = homeTypeIds((await call<{ data?: Array<{ id: number; name: string }> }>("/data/hotelTypes")).data ?? []);
  // Without a type we would get hotels, which is not what the traveller asked for.
  if (!types.length) throw new Error("Nuitee lists no apartment or house types");
  const homes = await placesIn(place, { hotelTypeIds: types.join(","), limit: "80" });
  return { homes, rates: homes.length ? await ratesFor(ctx, homes.map((h) => h.id), stop.checkin, stop.checkout) : [] };
}
function homesFor(ctx: SearchContext, stop: StopPlan, place: Place) {
  const known = homeSearches.get(ctx) ?? new Map();
  homeSearches.set(ctx, known);
  const key = `${stop.code} ${stop.checkin} ${stop.checkout}`;
  if (!known.has(key)) known.set(key, findHomes(ctx, stop, place));
  return known.get(key)!;
}

export const nuiteeHotels: HotelProvider = {
  name: "nuitee",
  async search(ctx, stop, stars) {
    const place = findPlace(stop.code);
    if (!place) return [];
    if (wantsHome(ctx.check)) {
      const { homes, rates } = await homesFor(ctx, stop, place);
      return toOptions(homes, homesAtLevel(rates, stars), stop, stars, ctx, place.city);
    }
    // Exact star level first, so prices match the standard the traveller asked for.
    const hotels = (await placesIn(place, { starRating: String(stars), limit: "40" })).filter((h) => !h.stars || Math.round(h.stars) === stars);
    if (!hotels.length) return [];
    return toOptions(hotels, await ratesFor(ctx, hotels.map((h) => h.id), stop.checkin, stop.checkout), stop, stars, ctx, place.city);
  },
};
