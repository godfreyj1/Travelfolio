/**
 * Every place a visitor can pick, worldwide (server only). The cities in places.ts have
 * their own prices and sights; the rest come from src/data/places.tsv with prices estimated
 * from the country. How the files in src/data are made: scripts/places/README.md.
 */
import { readFileSync } from "fs";
import path from "path";
import { BR_CITIES } from "@/i18n/br-cities";
import { BR_FORMS } from "@/i18n/br-forms";
import { PT_CITIES } from "@/i18n/pt-cities";
import { PT_FORMS } from "@/i18n/pt-forms";
import { countryName } from "./countries";
import { HOME_CURRENCY } from "./currency";
import type { Lang } from "./i18n";
import { PLACES, distanceKm, findPlace as findCurated, type Place, type PlaceChoice } from "./places";
import { COUNTRY_ALIASES, simplify } from "./simplify";

/** Typical 3-star room per night in EUR, mid-season. Rough placeholders, like the prices in places.ts. */
const ROOM_EUR: Record<string, number> = {};
for (const [eur, countries] of Object.entries({
  35: "AF BD BF BI IN KG LA MM NE NP PK TJ VN",
  45: "BO BT BY BJ DZ EG ER GE GM GN GW ID IQ IR KH KP LK LS MD MG MK ML MW MZ NI PH PS PY SY SZ TG TN TM UA UG UZ XK YE",
  55: "AL AM AR AZ BA CM CN CO EC ET GH GT HN KE KZ LR LY MA MN MY NA PE RS RW SD SL SN SO SS SV TH TZ VE ZA ZM ZW",
  70: "BG BR BW BZ CF CG CI CL CR CU CV CZ DJ DO GA GQ GY HU JO KM LT LV ME MR MU NG PL RO RU SA SK SR ST TD TL TR TW",
  85: "AE AO BN CD CY EE FJ GR HR JM KR LB MX MT OM PA PT QA SI UY",
  100: "AW BE BH CW DE ES FI GF GP HK JP KW MF MO MQ NC NZ PG PR RE SB TT VU WF WS YT",
  115: "AT AU CA FR GB IE IT LU NL SC SE TO CK KI MH FM NR NU PW TK TV AS GU MP",
  140: "AD AG BB BL BQ BS DK FO GD GL IL KN KY LC MC MS NO PF SG SX TC US VC VG VI AI DM BM IS LI CH MV",
})) for (const c of countries.split(" ")) ROOM_EUR[c] = Number(eur);

/** Where hotels usually add a tourist tax. */
const TOURIST_TAX = new Set("AT BE BG CH CZ DE ES FR GR HR HU IT LT LV MT NL PL PT RO SI SK ME AL AE MA MV MY ID JP".split(" "));

/** Things to do that exist everywhere, for places without sights of their own. EUR, scaled to local prices. */
const COMMON_SIGHTS = [
  { title: "Guided walking tour", price: 20, hours: 3 }, { title: "Main museum or landmark", price: 12, hours: 2 },
  { title: "Local food tour", price: 45, hours: 3 }, { title: "Guided day trip nearby", price: 75, hours: 8 },
];

interface Row {
  code: string; city: string; country: string; region: string; lat: number; lon: number; utc: number;
  gateway: string; // code of the city whose airport visitors use, when it has none of its own
  size: string; // its airport: L(arge), M(edium), S(mall)
  land: number; // places with the same number can be reached without crossing the sea
  names: string; // every name, simplified, for the search
  portuguese: string; // its name in Portugal, when it is the best-known place of that name
  brazilian: string; // the same for Brazil
}

interface World { rows: Row[]; byCode: Map<string, Row>; noStation: Set<string>; cityNames: Set<string>; countries: Array<{ code: string; names: string[] }> }
let loaded: World | undefined;

function world(): World {
  if (loaded) return loaded;
  const curated = new Map(PLACES.map((p) => [p.code, p]));
  const byCode = new Map<string, Row>();
  const cityNames = new Set<string>();
  const rows: Row[] = [];
  // The file is sorted with the best-known places first.
  for (const line of readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "src/data/places.tsv"), "utf8").split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const [code, name, country, region, lat, lon, utc, gateway, size, land, , airports, others] = line.split("\t");
    const own = curated.get(code);
    const city = own?.city ?? name;
    const portuguese = cityNames.has(city) ? "" : (own ? PT_FORMS[city] : PT_CITIES[city]) ?? "";
    const brazilian = cityNames.has(city) ? "" : (own ? BR_FORMS[city] : BR_CITIES[city]) ?? portuguese;
    const names = [...new Set([city, name, portuguese, brazilian, ...others.split(";")].filter(Boolean).map(simplify))];
    const row: Row = { code, city, country, region, lat: Number(lat), lon: Number(lon), utc: Number(utc), gateway, size, land: Number(land), names: `|${names.join("|")}|`, portuguese, brazilian };
    rows.push(row);
    byCode.set(code, row);
    cityNames.add(city);
    for (const a of airports.split(",")) if (a && !byCode.has(a)) byCode.set(a, row);
  }
  const countries = [...new Set(rows.map((r) => r.country))].map((code) => ({ code, names: [...[countryName(code), countryName(code, "pt"), countryName(code, "br")].map(simplify), ...(COUNTRY_ALIASES[code] ?? [])] }));
  const noStation = new Set(readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "src/data/no-station.txt"), "utf8").split("\n"));
  return (loaded = { rows, byCode, noStation, cityNames, countries });
}

const EUROPE_BY_RAIL = new Set("AT BE CH CZ DE DK ES FI FR GB HU IE IT LU NL NO PL PT SE SI SK".split(" "));
const ASIA_BY_RAIL = new Set("CN JP KR TW".split(" "));
/** False for a town without a railway station. Only known where trains are the usual choice, except in China, where the station data has gaps. */
export const hasStation = (p: Place) => !world().noStation.has(p.code);
/** Whether a train between two cities is the usual choice. */
export const goodRail = (a: Place, b: Place) =>
  a.country === b.country && (EUROPE_BY_RAIL.has(a.country) || ASIA_BY_RAIL.has(a.country)) && hasStation(a) && hasStation(b);

/** Whether you can travel between two places without a boat or a plane. */
export function sameLand(a: Place, b: Place): boolean {
  const { byCode } = world();
  const [x, y] = [byCode.get(a.code)?.land, byCode.get(b.code)?.land];
  return x === undefined || y === undefined || x === y;
}

/** Whether airlines run long flights to the place's own airport. */
export const bigAirport = (p: Place) => Boolean(findCurated(p.code)) || world().byCode.get(p.code)?.size === "L";

const made = new Map<string, Place>();

/** The place with this code, or served by this airport. */
export function findPlace(code: string): Place | undefined {
  const c = code.trim().toUpperCase();
  const own = findCurated(c);
  if (own) return own;
  const row = world().byCode.get(c);
  if (!row) return undefined;
  const known = findCurated(row.code) ?? made.get(row.code);
  if (known) return known;
  const room = ROOM_EUR[row.country] ?? 80;
  const gate = row.gateway ? world().byCode.get(row.gateway) : undefined;
  const km = gate ? distanceKm(row, gate) : 20;
  const place: Place = {
    code: row.code, utc: row.utc, city: row.city, country: row.country, lat: row.lat, lon: row.lon,
    hotel3Star: room,
    touristTaxPerNight: TOURIST_TAX.has(row.country) ? 2 : 0,
    airportTransferPublic: Math.round((4 + km * 0.2) * (0.5 + room / 140)),
    airportTransferPrivate: Math.round((20 + km * 2) * (0.5 + room / 140)),
    transitPerDay: Math.round(3 + room * 0.045),
    sights: COMMON_SIGHTS.map((s) => ({ ...s, price: Math.max(5, Math.round(s.price * (0.4 + room / 150))) })),
    general: true,
    ...(row.gateway ? { airportCode: row.gateway } : {}),
  };
  made.set(row.code, place);
  return place;
}

/** A name that finds the right town on other sites, where many towns share one. */
export const searchName = (p: Place) => (p.general ? `${p.city}, ${countryName(p.country)}` : p.city);

export const isCityName = (name: string) => world().cityNames.has(name) || PLACES.some((p) => p.city === name);

const choice = (r: Row, lang: Lang): PlaceChoice => ({
  code: r.code, name: (lang === "pt" ? r.portuguese : lang === "br" ? r.brazilian : "") || r.city, country: r.country,
  where: [r.region, countryName(r.country, lang)].filter(Boolean).join(", "),
});

/** The name to show for a place already chosen. */
export function placeChoice(code: string, lang: Lang): PlaceChoice | undefined {
  const row = world().byCode.get(findPlace(code)?.code ?? "");
  return row && choice(row, lang);
}

export const countriesWithPlaces = () => world().countries.map((c) => c.code);

/** The best-known place of this name in a country, or simply its best-known place. */
export function placeIn(country: string, name?: string): Place | undefined {
  const mine = world().rows.filter((r) => r.country === country);
  const typed = name && `|${simplify(name)}|`;
  const row = typed ? mine.find((r) => simplify(r.city) === simplify(name)) ?? mine.find((r) => r.names.includes(typed)) : mine[0];
  return row && findPlace(row.code);
}

/**
 * Airports nobody can start a trip from here, although the airport data lists flights: mines and resorts with
 * charters only, small towns where we found no airline today, and the Portuguese regional line
 * (Bragança, Vila Real, Viseu, Portimão), which lands in Cascais and not at an airport with onward flights. In Brazil: airports that neither Azul, Gol nor LATAM
 * serves (airportroutes.com, 26 December 2026), or only with the smallest planes.
 */
const NO_START = new Set(("CKW GYZ KQR LER MCV OLP OOD PXH HIS MHU OOM PTJ PUG MBD MZQ BGC VRL VSE PRM "
  + "SOD CAW PGZ MVF AQA LAJ CAU PAV TUR TOW CFB UMU GUZ TJL PYT JPE VAL SRA FBE MNX SET UVI BVS CJZ OPP CEL GGF CAF RBB BAZ GGJ IRZ LBR TGQ").split(" "));
const isStart = (r: Row) => r.country in HOME_CURRENCY && !r.gateway && Boolean(r.size) && !NO_START.has(r.code);

/** Where someone living in this place would fly from: its own airport, or the nearest one that suits. Nothing outside the countries we sell in. */
export function startFor(code: string): Place | undefined {
  const { rows, byCode } = world();
  const row = byCode.get(findPlace(code)?.code ?? "");
  if (!row || !(row.country in HOME_CURRENCY)) return undefined;
  if (isStart(row)) return findPlace(row.code);
  const gate = byCode.get(row.gateway);
  if (gate && isStart(gate) && gate.country === row.country) return findPlace(gate.code);
  // Better a bigger airport somewhat further away than an airstrip.
  const far = (r: Row) => (distanceKm(row, r) + 15) * (r.size === "L" ? 1 : r.size === "M" ? 1.9 : 5) * (r.land === row.land ? 1 : 2.5);
  const best = rows.filter((r) => r.country === row.country && isStart(r)).reduce((a, b) => (far(b) < far(a) ? b : a));
  return findPlace(best.code);
}

/** Cities to start from, for what a visitor typed. A town without an airport gives the nearest one. With nothing typed: all of `near`. */
export function searchStarts(typed: string, lang: Lang, near = "PT"): PlaceChoice[] {
  const { rows, byCode, countries } = world();
  const q = simplify(typed.slice(0, 60));
  const all = (country: string) => rows.filter((r) => r.country === country && isStart(r)).map((r) => choice(r, lang));
  if (!q) return all(near in HOME_CURRENCY ? near : "PT");
  const found = new Map<string, PlaceChoice>();
  const add = (p: PlaceChoice) => { if (!found.has(p.code)) found.set(p.code, p); };
  const airport = /^[a-z]{3}$/.test(q) ? byCode.get(q.toUpperCase()) : undefined;
  if (airport && isStart(airport)) add(choice(airport, lang));
  for (const c of countries) if (c.code in HOME_CURRENCY && q.length > 3 && c.names.some((n) => n.startsWith(q))) all(c.code).forEach(add);
  const hits = rows.filter((r) => r.country in HOME_CURRENCY).map((r) => ({ r, m: match(r, q) })).filter((x) => x.m).sort((a, b) => b.m - a.m);
  for (const { r } of hits) if (isStart(r)) add(choice(r, lang));
  for (const { r } of hits.slice(0, 40)) {
    const start = isStart(r) ? undefined : byCode.get(startFor(r.code)?.code ?? "");
    if (start) add({ ...choice(start, lang), nearestTo: choice(r, lang).name });
  }
  return [...found.values()];
}

/** How well a place's names match what was typed: 3 the whole name, 2 its start, 1 the start of a later word. */
function match(row: Row, typed: string): number {
  if (row.names.includes(`|${typed}|`)) return 3;
  if (row.names.includes(`|${typed}`)) return 2;
  return row.names.includes(` ${typed}`) ? 1 : 0;
}

/**
 * Places for what a visitor typed: a city in any of our languages, a country, both ("nara japan"),
 * or an airport code. With nothing typed: well-known places, in `near` (a country) if given.
 */
export function searchPlaces(typed: string, lang: Lang, near?: string, limit = 30): PlaceChoice[] {
  const { rows, byCode, countries } = world();
  const q = simplify(typed.slice(0, 60));
  const inCountry = (code: string) => rows.filter((r) => r.country === code).slice(0, limit);
  if (!q) return (near ? inCountry(near) : rows.slice(0, limit)).map((r) => choice(r, lang));

  const found = new Set<Row>();
  // An airport code, unless it is also how a well-known city's name starts ("bar").
  const airport = /^[a-z]{3}$/.test(q) ? byCode.get(q.toUpperCase()) : undefined;
  const country = q.length < 2 ? [] : countries.filter((c) => c.names.some((n) => n === q || (q.length > 3 && n.startsWith(q))));
  const byName: Row[][] = [[], [], [], []];
  for (const r of rows) byName[match(r, q)].push(r);
  // "Paris" is a whole name in 20 towns: only the best-known one goes before cities that start the same way.
  const [exact, ...sameName] = byName[3];
  if (exact) found.add(exact);
  if (airport) found.add(airport);
  for (const c of country) inCountry(c.code).forEach((r) => found.add(r));
  for (const r of [...sameName.slice(0, 8), ...byName[2].slice(0, limit), ...sameName.slice(8), ...byName[1].slice(0, limit)]) found.add(r);

  // "nara japan", "paris texas"
  const words = q.split(" ");
  for (let i = words.length - 1; i > 0 && found.size < limit; i--) {
    const [city, place] = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const codes = new Set(countries.filter((c) => c.names.some((n) => n.startsWith(place))).map((c) => c.code));
    for (const r of rows) if ((codes.has(r.country) || (r.region && simplify(r.region).startsWith(place))) && match(r, city) >= 2) found.add(r);
  }
  return [...found].slice(0, limit).map((r) => choice(r, lang));
}
