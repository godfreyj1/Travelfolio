/**
 * Links for travel between two cities. They open the way of travelling that the plan is built and
 * priced on, never a page comparing it with others: a train leg opens trains.
 */
import { countryName } from "../countries";
import { airportOf } from "../trip";
import type { HopOption } from "../types";
import { findPlace } from "../world";
import { legSearchLink } from "./links";

/**
 * Routes whose trains-only page on Rome2Rio was opened and read on 28 December 2026, with the average
 * journey in minutes it gave. A route without trains has an error page there, so look before adding one.
 */
const TRAINS = `
LIS OPO 169
LIS FAO 200
OPO FAO 354
MAD BCN 200
PAR NCE 352
ROM FLR 109
FLR VCE 134
ROM VCE 244
TYO KYO 140
TYO OSA 159
KYO OSA 22
LON EDI 269
VIE SZG 158
SZG INN 109
BRU G2800931 79
G2800931 G2797656 27
PRG G3077889 149
PRG BRQ 172
BER MUC 306
OSL BGO 419
SEL PUS 155
DUB G2964180 150
`;
const pair = (a: string, b: string) => [a, b].sort().join(" ");
const checked = new Map(TRAINS.trim().split("\n").map((row) => { const [a, b, min] = row.split(" "); return [pair(a, b), Number(min)]; }));
export const CHECKED_TRAINS = [...checked.keys()];

/** Our name for the place isn't the station's town. */
const TOWN: Record<string, string> = { FAO: "Faro" };

type Leg = Pick<HopOption, "from" | "to" | "mode" | "date">;

/** The journey time from the train page. It wins over the estimate on orders from before we looked it up. */
export const hopMinutes = (h: Leg & { minutes: number }) => (h.mode === "rail" ? checked.get(pair(h.from, h.to)) : undefined) ?? h.minutes;

/** The country is always named: "Porto to Algarve" alone opened a town in Brazil. */
export function hopUrl(h: Leg, adults: number): string {
  if (h.mode === "flight") return legSearchLink(airportOf(h.from), airportOf(h.to), h.date, "economy", adults);
  const place = (code: string) => { const p = findPlace(code); return { town: TOWN[code] ?? p?.city ?? code, country: countryName(p?.country) }; };
  const [a, b] = [place(h.from), place(h.to)];
  if (h.mode === "rail" && checked.has(pair(h.from, h.to))) {
    const slug = (p: typeof a) => encodeURIComponent(`${p.town} ${p.country}`.replace(/ /g, "-"));
    return `https://www.rome2rio.com/Train/${slug(a)}/${slug(b)}`;
  }
  const day = new Date(`${h.date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const what = { rail: "train", coach: "bus", ferry: "ferry" }[h.mode];
  return `https://www.google.com/search?q=${encodeURIComponent(`${what} tickets from ${a.town}, ${a.country} to ${b.town}, ${b.country} on ${day}`)}`;
}

export const HOP_LINK_TEXT: Record<HopOption["mode"], string> = { rail: "Train times and prices", coach: "Find a coach", ferry: "Find a ferry", flight: "Find this flight" };
