import type { Cabin } from "../types";

/** Public deep links. Affiliate IDs are appended when configured in env. */

const cabinWord: Record<Cabin, string> = {
  economy: "economy",
  premium_economy: "premium economy",
  business: "business class",
  first: "first class",
};

export function flightSearchLink(o: string, d: string, depart: string, ret: string, cabin: Cabin, adults: number) {
  const q = `Flights from ${o} to ${d} on ${depart} returning ${ret} ${cabinWord[cabin]} ${adults} adults`;
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}`;
}

export function hotelSearchLink(city: string, checkin: string, checkout: string, adults: number, rooms: number, stars: number) {
  const p = new URLSearchParams({
    ss: city,
    checkin,
    checkout,
    group_adults: String(adults),
    no_rooms: String(rooms),
    nflt: `class=${stars}`,
  });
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
