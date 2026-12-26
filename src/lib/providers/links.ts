import type { Cabin } from "../types";

/** Public deep links. Affiliate IDs are appended when configured in env. */

const cabinWord: Record<Cabin, string> = {
  economy: "economy",
  premium_economy: "premium economy",
  business: "business class",
  first: "first class",
};

/**
 * One flight leg on Google Flights, pre-filled with route, date, cabin and
 * travellers. Google fills single routes from text reliably; it does not fill
 * multi-city trips from text, so multi-city plans get one link per leg.
 */
export function legSearchLink(from: string, to: string, date: string, cabin: Cabin, adults: number) {
  const q = `One way flights from ${from} to ${to} on ${date} ${cabinWord[cabin]} ${adults} adult${adults > 1 ? "s" : ""}`;
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}`;
}

/** A return trip on Google Flights, pre-filled the same way. */
export function flightSearchLink(from: string, to: string, out: string, back: string, cabin: Cabin, adults: number) {
  const q = `Flights from ${from} to ${to} on ${out} returning ${back} ${cabinWord[cabin]} ${adults} adult${adults > 1 ? "s" : ""}`;
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}`;
}

/** Ways to get between two cities (train, bus, flight) with operators to book. */
export function railSearchLink(from: string, to: string) {
  const slug = (x: string) => encodeURIComponent(x.replace(/\s*\(.*\)/, "").replace(/ /g, "-"));
  return `https://www.rome2rio.com/map/${slug(from)}/${slug(to)}`;
}

/** Pass 0 stars when searching for one hotel by name: a star filter could hide it. */
export function hotelSearchLink(city: string, checkin: string, checkout: string, adults: number, rooms: number, stars: number) {
  const p = new URLSearchParams({
    ss: city,
    checkin,
    checkout,
    group_adults: String(adults),
    no_rooms: String(rooms),
  });
  if (stars) p.set("nflt", `class=${stars}`);
  if (process.env.BOOKING_AFFILIATE_ID) p.set("aid", process.env.BOOKING_AFFILIATE_ID);
  return `https://www.booking.com/searchresults.html?${p.toString()}`;
}

export function activitySearchLink(city: string, title: string) {
  const p = new URLSearchParams({ q: `${city} ${title}` });
  if (process.env.GETYOURGUIDE_PARTNER_ID) p.set("partner_id", process.env.GETYOURGUIDE_PARTNER_ID);
  return `https://www.getyourguide.com/s/?${p.toString()}`;
}

export function transitLink(from: string, to: string) {
  const p = new URLSearchParams({ api: "1", origin: from, destination: to, travelmode: "transit" });
  return `https://www.google.com/maps/dir/?${p.toString()}`;
}

/** Stations and stops around a hotel or city centre. */
export function stationsLink(near: string) {
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: `train and metro stations near ${near}` }).toString()}`;
}

/** Car hire comparison. Add a broker affiliate (e.g. Rentalcars, DiscoverCars) with a deep link before launch. */
export function carSearchLink(pickupCity: string, dropoffCity: string) {
  const q = pickupCity === dropoffCity ? `car hire ${pickupCity}` : `one way car hire ${pickupCity} to ${dropoffCity}`;
  const id = process.env.CAR_AFFILIATE_URL;
  return id ? `${id}${encodeURIComponent(pickupCity)}` : `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}
