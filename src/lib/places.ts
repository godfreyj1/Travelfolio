/**
 * Reference data used by the stand-in (mock) providers and by the free budget
 * check's historical corridor estimates. Prices are rough EUR placeholders for
 * development only. Replace with a real seed dataset (see README).
 */
export interface Place {
  code: string; // IATA city or main airport code
  utc: number; // standard-time UTC offset in hours (ignores daylight saving)
  city: string;
  country: string; // ISO-2
  lat: number;
  lon: number;
  hotel3Star: number; // EUR per room-night, 3-star, mid-season
  touristTaxPerNight: number; // EUR per room-night, paid at property
  airportTransferPublic: number; // EUR per person, return
  airportTransferPrivate: number; // EUR per vehicle, return
  transitPerDay: number; // EUR per person per day
  sights: Array<{ title: string; price: number; hours: number; leadTime?: string }>;
  beaches?: string; // nearest beach area, for beach holidays
  airportCode?: string; // when the city has no airport of its own (e.g. Kyoto -> OSA)
  general?: boolean; // prices and sights estimated from the country, not looked up for this city (see world.ts)
}

/** A place in the city picker. */
export interface PlaceChoice {
  nearestTo?: string; // the town typed, when this is the airport its people would use
  code: string;
  name: string; // in the visitor's language
  country: string; // ISO-2
  where: string; // the country, and the region where a country has several towns of that name
}

export const PLACES: Place[] = [
  { code: "LIS", utc: 0, city: "Lisbon", country: "PT", lat: 38.77, lon: -9.13, hotel3Star: 95, touristTaxPerNight: 4, airportTransferPublic: 4, airportTransferPrivate: 60, transitPerDay: 7,
    sights: [{ title: "Jerónimos Monastery", price: 18, hours: 2, leadTime: "Book 3–5 days ahead in summer" }, { title: "Belém Tower", price: 10, hours: 1 }, { title: "Sintra day trip (Pena Palace)", price: 20, hours: 6, leadTime: "Timed entry sells out on weekends" }, { title: "Fado dinner show", price: 55, hours: 3 }] },
  { code: "OPO", utc: 0, city: "Porto", country: "PT", lat: 41.24, lon: -8.68, hotel3Star: 85, touristTaxPerNight: 3, airportTransferPublic: 4, airportTransferPrivate: 50, transitPerDay: 6,
    sights: [{ title: "Livraria Lello", price: 10, hours: 1, leadTime: "Book a time slot online" }, { title: "Port cellar tour (Gaia)", price: 25, hours: 2 }, { title: "Douro Valley day tour", price: 95, hours: 9 }] },
  { code: "JNB", utc: 2, city: "Johannesburg", country: "ZA", lat: -26.14, lon: 28.24, hotel3Star: 70, touristTaxPerNight: 0, airportTransferPublic: 18, airportTransferPrivate: 45, transitPerDay: 12,
    sights: [{ title: "Apartheid Museum", price: 9, hours: 3 }, { title: "Soweto guided tour", price: 45, hours: 5 }, { title: "Pilanesberg safari day trip", price: 150, hours: 11 }] },
  { code: "CPT", utc: 2, city: "Cape Town", country: "ZA", lat: -33.97, lon: 18.6, hotel3Star: 80, touristTaxPerNight: 0, airportTransferPublic: 10, airportTransferPrivate: 40, transitPerDay: 10,
    sights: [{ title: "Table Mountain cableway", price: 25, hours: 3 }, { title: "Robben Island tour", price: 30, hours: 4, leadTime: "Sells out days ahead in high season" }, { title: "Cape Peninsula day tour", price: 85, hours: 9 }] },
  { code: "LON", utc: 0, city: "London", country: "GB", lat: 51.47, lon: -0.45, hotel3Star: 150, touristTaxPerNight: 0, airportTransferPublic: 30, airportTransferPrivate: 120, transitPerDay: 12,
    sights: [{ title: "Tower of London", price: 40, hours: 3 }, { title: "Westminster Abbey", price: 34, hours: 2 }, { title: "West End show", price: 80, hours: 3, leadTime: "Popular shows sell out weeks ahead" }] },
  { code: "PAR", utc: 1, city: "Paris", country: "FR", lat: 49.01, lon: 2.55, hotel3Star: 150, touristTaxPerNight: 5, airportTransferPublic: 26, airportTransferPrivate: 120, transitPerDay: 9,
    sights: [{ title: "Louvre Museum (timed entry)", price: 22, hours: 3, leadTime: "Timed slots sell out 1–2 weeks ahead" }, { title: "Eiffel Tower summit", price: 36, hours: 2, leadTime: "Book 2–4 weeks ahead" }, { title: "Seine cruise", price: 17, hours: 1 }] },
  { code: "BCN", utc: 1, city: "Barcelona", country: "ES", lat: 41.3, lon: 2.08, hotel3Star: 120, touristTaxPerNight: 6, airportTransferPublic: 12, airportTransferPrivate: 70, transitPerDay: 8,
    sights: [{ title: "Sagrada Família", price: 26, hours: 2, leadTime: "Book 2+ weeks ahead" }, { title: "Park Güell", price: 10, hours: 2, leadTime: "Timed entry" }, { title: "Casa Batlló", price: 35, hours: 1.5 }] },
  { code: "ROM", utc: 1, city: "Rome", country: "IT", lat: 41.8, lon: 12.25, hotel3Star: 120, touristTaxPerNight: 6, airportTransferPublic: 28, airportTransferPrivate: 110, transitPerDay: 7,
    sights: [{ title: "Colosseum & Forum", price: 18, hours: 3, leadTime: "Book 2–4 weeks ahead" }, { title: "Vatican Museums", price: 25, hours: 4, leadTime: "Book 2+ weeks ahead" }, { title: "Borghese Gallery", price: 22, hours: 2, leadTime: "Mandatory reservation" }] },
  { code: "AMS", utc: 1, city: "Amsterdam", country: "NL", lat: 52.31, lon: 4.76, hotel3Star: 150, touristTaxPerNight: 18, airportTransferPublic: 12, airportTransferPrivate: 90, transitPerDay: 10,
    sights: [{ title: "Rijksmuseum", price: 25, hours: 3 }, { title: "Anne Frank House", price: 16, hours: 1.5, leadTime: "Tickets release 6 weeks ahead and sell out" }, { title: "Canal cruise", price: 18, hours: 1 }] },
  { code: "IST", utc: 3, city: "Istanbul", country: "TR", lat: 41.26, lon: 28.74, hotel3Star: 80, touristTaxPerNight: 2, airportTransferPublic: 10, airportTransferPrivate: 60, transitPerDay: 5,
    sights: [{ title: "Topkapı Palace", price: 45, hours: 3 }, { title: "Bosphorus cruise", price: 20, hours: 2 }, { title: "Basilica Cistern", price: 30, hours: 1 }] },
  { code: "DXB", utc: 4, city: "Dubai", country: "AE", lat: 25.25, lon: 55.36, hotel3Star: 90, touristTaxPerNight: 4, airportTransferPublic: 4, airportTransferPrivate: 50, transitPerDay: 6,
    sights: [{ title: "Burj Khalifa At the Top", price: 45, hours: 2, leadTime: "Sunset slots sell out" }, { title: "Desert safari", price: 60, hours: 6 }, { title: "Dubai Frame", price: 13, hours: 1 }] },
  { code: "TYO", utc: 9, city: "Tokyo", country: "JP", lat: 35.55, lon: 139.78, hotel3Star: 120, touristTaxPerNight: 1, airportTransferPublic: 40, airportTransferPrivate: 160, transitPerDay: 8,
    sights: [{ title: "teamLab Planets", price: 25, hours: 2, leadTime: "Book 2–3 weeks ahead" }, { title: "Shibuya Sky", price: 15, hours: 1.5, leadTime: "Sunset slots sell out" }, { title: "Ghibli Museum", price: 7, hours: 2, leadTime: "Tickets release monthly and sell out fast" }, { title: "Day trip to Nikko", price: 60, hours: 9 }] },
  { code: "BKK", utc: 7, city: "Bangkok", country: "TH", lat: 13.69, lon: 100.75, hotel3Star: 50, touristTaxPerNight: 0, airportTransferPublic: 4, airportTransferPrivate: 30, transitPerDay: 4,
    sights: [{ title: "Grand Palace", price: 14, hours: 3 }, { title: "Floating market tour", price: 35, hours: 6 }, { title: "Ayutthaya day trip", price: 45, hours: 9 }] },
  { code: "HKT", utc: 7, city: "Phuket", country: "TH", lat: 8.11, lon: 98.31, hotel3Star: 55, touristTaxPerNight: 0, airportTransferPublic: 6, airportTransferPrivate: 30, transitPerDay: 6,
    sights: [{ title: "Phi Phi islands boat tour", price: 60, hours: 8 }, { title: "Big Buddha & Old Town tour", price: 30, hours: 4 }] },
  { code: "MRU", utc: 4, city: "Mauritius", country: "MU", lat: -20.43, lon: 57.68, hotel3Star: 110, touristTaxPerNight: 3, airportTransferPublic: 10, airportTransferPrivate: 60, transitPerDay: 10,
    sights: [{ title: "Catamaran day cruise", price: 70, hours: 7 }, { title: "Chamarel & Black River Gorges tour", price: 55, hours: 7 }] },
  { code: "SAO", utc: -3, city: "São Paulo", country: "BR", lat: -23.43, lon: -46.47, hotel3Star: 70, touristTaxPerNight: 0, airportTransferPublic: 10, airportTransferPrivate: 50, transitPerDay: 5,
    sights: [{ title: "MASP art museum", price: 15, hours: 2 }, { title: "Food market tour", price: 40, hours: 3 }] },
  { code: "RIO", utc: -3, city: "Rio de Janeiro", country: "BR", lat: -22.81, lon: -43.25, hotel3Star: 80, touristTaxPerNight: 0, airportTransferPublic: 6, airportTransferPrivate: 45, transitPerDay: 5,
    sights: [{ title: "Christ the Redeemer (train)", price: 25, hours: 3, leadTime: "Book ahead for sunrise" }, { title: "Sugarloaf cable car", price: 30, hours: 2 }] },
  { code: "NYC", utc: -5, city: "New York", country: "US", lat: 40.64, lon: -73.78, hotel3Star: 200, touristTaxPerNight: 6, airportTransferPublic: 22, airportTransferPrivate: 150, transitPerDay: 11,
    sights: [{ title: "Statue of Liberty & Ellis Island", price: 25, hours: 4, leadTime: "Crown access books out months ahead" }, { title: "Top of the Rock", price: 40, hours: 1.5 }, { title: "Broadway show", price: 110, hours: 3 }] },
  { code: "SIN", utc: 8, city: "Singapore", country: "SG", lat: 1.36, lon: 103.99, hotel3Star: 140, touristTaxPerNight: 0, airportTransferPublic: 4, airportTransferPrivate: 50, transitPerDay: 6,
    sights: [{ title: "Gardens by the Bay domes", price: 35, hours: 3 }, { title: "Night Safari", price: 40, hours: 3 }] },
  { code: "ZNZ", utc: 3, city: "Zanzibar", country: "TZ", lat: -6.22, lon: 39.22, hotel3Star: 70, touristTaxPerNight: 4, airportTransferPublic: 20, airportTransferPrivate: 40, transitPerDay: 8,
    sights: [{ title: "Stone Town walking tour", price: 20, hours: 3 }, { title: "Spice farm tour", price: 25, hours: 4 }, { title: "Mnemba snorkelling trip", price: 60, hours: 6 }] },
  { code: "KYO", utc: 9, city: "Kyoto", country: "JP", lat: 35.01, lon: 135.77, airportCode: "OSA", hotel3Star: 110, touristTaxPerNight: 2, airportTransferPublic: 30, airportTransferPrivate: 150, transitPerDay: 8,
    sights: [{ title: "Fushimi Inari shrine", price: 0, hours: 3 }, { title: "Kinkaku-ji (Golden Pavilion)", price: 3, hours: 1.5 }, { title: "Tea ceremony experience", price: 35, hours: 1.5, leadTime: "Book a few days ahead" }, { title: "Arashiyama bamboo grove & monkey park", price: 5, hours: 4 }] },
  { code: "OSA", utc: 9, city: "Osaka", country: "JP", lat: 34.43, lon: 135.23, hotel3Star: 95, touristTaxPerNight: 2, airportTransferPublic: 22, airportTransferPrivate: 140, transitPerDay: 8,
    sights: [{ title: "Osaka Castle", price: 4, hours: 2 }, { title: "Dotonbori street-food tour", price: 50, hours: 3 }, { title: "Universal Studios Japan", price: 60, hours: 8, leadTime: "Express passes sell out" }, { title: "Nara day trip (deer park)", price: 15, hours: 6 }] },
  { code: "FLR", utc: 1, city: "Florence", country: "IT", lat: 43.81, lon: 11.2, hotel3Star: 130, touristTaxPerNight: 6, airportTransferPublic: 6, airportTransferPrivate: 60, transitPerDay: 5,
    sights: [{ title: "Uffizi Gallery", price: 25, hours: 3, leadTime: "Book 1–2 weeks ahead" }, { title: "Accademia (David)", price: 16, hours: 1.5, leadTime: "Book ahead" }, { title: "Duomo climb", price: 30, hours: 2, leadTime: "Timed slots sell out" }, { title: "Chianti wine tour", price: 90, hours: 8 }] },
  { code: "VCE", utc: 1, city: "Venice", country: "IT", lat: 45.5, lon: 12.35, hotel3Star: 160, touristTaxPerNight: 5, airportTransferPublic: 16, airportTransferPrivate: 120, transitPerDay: 15,
    sights: [{ title: "Doge's Palace", price: 30, hours: 2 }, { title: "St Mark's Basilica", price: 6, hours: 1, leadTime: "Book to skip the queue" }, { title: "Murano & Burano boat trip", price: 25, hours: 5 }, { title: "Gondola ride", price: 90, hours: 0.5 }] },
  { code: "MAD", utc: 1, city: "Madrid", country: "ES", lat: 40.49, lon: -3.57, hotel3Star: 110, touristTaxPerNight: 0, airportTransferPublic: 6, airportTransferPrivate: 50, transitPerDay: 6,
    sights: [{ title: "Prado Museum", price: 15, hours: 3 }, { title: "Royal Palace", price: 14, hours: 2 }, { title: "Tapas walking tour", price: 60, hours: 3 }, { title: "Toledo day trip", price: 45, hours: 8 }] },
  { code: "NCE", utc: 1, city: "Nice", country: "FR", lat: 43.66, lon: 7.21, hotel3Star: 130, touristTaxPerNight: 3, airportTransferPublic: 3, airportTransferPrivate: 50, transitPerDay: 5,
    sights: [{ title: "Old Town & Castle Hill", price: 0, hours: 3 }, { title: "Monaco & Èze day trip", price: 60, hours: 8 }, { title: "Promenade beach club day", price: 30, hours: 5 }, { title: "Matisse Museum", price: 12, hours: 1.5 }] },
  { code: "CNX", utc: 7, city: "Chiang Mai", country: "TH", lat: 18.77, lon: 98.96, hotel3Star: 40, touristTaxPerNight: 0, airportTransferPublic: 5, airportTransferPrivate: 15, transitPerDay: 4,
    sights: [{ title: "Doi Suthep temple", price: 3, hours: 3 }, { title: "Ethical elephant sanctuary", price: 70, hours: 7, leadTime: "Book a week ahead" }, { title: "Thai cooking class", price: 30, hours: 4 }, { title: "Night bazaar food walk", price: 0, hours: 2 }] },
  { code: "DUR", utc: 2, city: "Durban", country: "ZA", lat: -29.61, lon: 31.12, hotel3Star: 65, touristTaxPerNight: 0, airportTransferPublic: 8, airportTransferPrivate: 35, transitPerDay: 10,
    sights: [{ title: "uShaka Marine World", price: 15, hours: 4 }, { title: "Golden Mile beach", price: 0, hours: 3 }, { title: "Hluhluwe-iMfolozi safari day", price: 120, hours: 11 }, { title: "Valley of a Thousand Hills tour", price: 50, hours: 6 }] },
  { code: "FAO", utc: 0, city: "Algarve (Faro)", country: "PT", lat: 37.01, lon: -7.97, hotel3Star: 90, touristTaxPerNight: 2, airportTransferPublic: 4, airportTransferPrivate: 40, transitPerDay: 8,
    sights: [{ title: "Benagil sea caves boat trip", price: 30, hours: 2, leadTime: "Summer slots sell out" }, { title: "Ria Formosa island hopping", price: 30, hours: 4 }, { title: "Beach day at Praia da Marinha", price: 0, hours: 5 }] },

];

/** Rough holiday-type tags from an activity title, used to rank activities. */
export function sightTags(title: string): string[] {
  const t = title.toLowerCase();
  const tags: string[] = [];
  const rules: Array<[string, RegExp]> = [
    ["cultural", /museum|palace|monastery|abbey|temple|cistern|gallery|house|fado|show|tower of|colosseum|vatican|sagrada|batll|lello|apartheid|ghibli|stone town|christ|statue|old town|grand palace|buddha|masp|borghese|louvre|rijks|topkap|westminster/],
    ["beach", /island|cruise|snorkel|catamaran|boat|beach|phi phi|mnemba/],
    ["nature", /safari|park|mountain|valley|gorge|peninsula|nikko|garden|douro|sintra|table mountain|pilanesberg|chamarel|spice/],
    ["food", /food|market|wine|cellar|port |dinner|spice|floating/],
    ["city", /sky|top of|frame|burj|eiffel|tower|cable|teamlab|broadway|west end|sugarloaf|shibuya/],
    ["adventure", /safari|desert|snorkel|cable|day trip|tour/],
    ["family", /safari|teamlab|ghibli|night safari|garden|cruise|cable|park/],
    ["relaxation", /cruise|catamaran|garden|island|beach/],
  ];
  for (const [tag, re] of rules) if (re.test(t)) tags.push(tag);
  return tags;
}

/** Country facts shown in the traveller watch-outs. Check before travel; these change. */
export interface CountryInfo {
  code: string;
  name: string;
  currency: string;
  plugs: string;
  tipping: string;
  note?: string;
}

export const COUNTRIES: CountryInfo[] = [
  { code: "PT", name: "Portugal", currency: "Euro (EUR)", plugs: "Type F", tipping: "Optional; round up or 5–10% in restaurants" },
  { code: "ZA", name: "South Africa", currency: "Rand (ZAR)", plugs: "Types M and N (some C)", tipping: "10–15% in restaurants; tip car guards and fuel attendants" },
  { code: "GB", name: "United Kingdom", currency: "Pound (GBP)", plugs: "Type G", tipping: "10–12.5% if service isn't already added" },
  { code: "FR", name: "France", currency: "Euro (EUR)", plugs: "Type E", tipping: "Service included; round up for good service" },
  { code: "ES", name: "Spain", currency: "Euro (EUR)", plugs: "Type F", tipping: "Optional; 5–10% for good service" },
  { code: "IT", name: "Italy", currency: "Euro (EUR)", plugs: "Types F and L", tipping: "Often a cover charge (coperto); tipping optional", note: "City tourist tax is paid in cash at many hotels." },
  { code: "NL", name: "Netherlands", currency: "Euro (EUR)", plugs: "Type F", tipping: "Optional; round up or 5–10%" },
  { code: "TR", name: "Türkiye", currency: "Lira (TRY)", plugs: "Type F", tipping: "5–10% in restaurants", note: "Prices change quickly with the exchange rate." },
  { code: "AE", name: "United Arab Emirates", currency: "Dirham (AED)", plugs: "Type G", tipping: "10% if service isn't included", note: "Dress modestly in public places and during Ramadan." },
  { code: "JP", name: "Japan", currency: "Yen (JPY)", plugs: "Types A and B (100V)", tipping: "Not expected; can cause confusion", note: "Cash is still common; get an IC transit card on arrival." },
  { code: "TH", name: "Thailand", currency: "Baht (THB)", plugs: "Types A, B, C and O", tipping: "Small tips appreciated; 10% in nicer restaurants", note: "Cover shoulders and knees at temples." },
  { code: "MU", name: "Mauritius", currency: "Rupee (MUR)", plugs: "Types C and G", tipping: "Optional; 5–10%" },
  { code: "BR", name: "Brazil", currency: "Real (BRL)", plugs: "Types C and N", tipping: "10% service usually added to the bill" },
  { code: "US", name: "United States", currency: "Dollar (USD)", plugs: "Types A and B (120V)", tipping: "18–20% in restaurants is expected", note: "Prices are shown before sales tax." },
  { code: "SG", name: "Singapore", currency: "Dollar (SGD)", plugs: "Type G", tipping: "Not expected; service charge usually added" },
  { code: "TZ", name: "Tanzania", currency: "Shilling (TZS); USD widely used", plugs: "Types D and G", tipping: "About 10%; tip guides and drivers" },
];

export function countryInfo(code: string) {
  return COUNTRIES.find((c) => c.code === code);
}

/**
 * Peak and low months by country (1 = January). Rough guide used to adjust
 * estimates and give a "best value" tip; replace with real fare history.
 */
const SEASONS: Record<string, { peak: number[]; low: number[] }> = {
  PT: { peak: [6, 7, 8], low: [1, 2, 11] }, ES: { peak: [6, 7, 8], low: [1, 2, 11] }, FR: { peak: [6, 7, 8], low: [1, 2, 11] },
  IT: { peak: [6, 7, 8], low: [1, 2, 11] }, NL: { peak: [4, 7, 8], low: [1, 2, 11] }, GB: { peak: [7, 8, 12], low: [1, 2, 3] },
  TR: { peak: [6, 7, 8], low: [1, 2, 12] }, AE: { peak: [12, 1, 2], low: [6, 7, 8] }, JP: { peak: [3, 4, 10, 11], low: [1, 2, 6] },
  TH: { peak: [12, 1, 2], low: [6, 9, 10] }, MU: { peak: [10, 11, 12], low: [5, 6, 7] }, BR: { peak: [12, 1, 2], low: [5, 6, 8] },
  US: { peak: [6, 7, 12], low: [1, 2, 11] }, SG: { peak: [6, 7, 12], low: [2, 3, 9] }, TZ: { peak: [7, 8, 12], low: [4, 5, 11] },
  ZA: { peak: [12, 1, 4], low: [5, 6, 8] },
};

export type Season = "peak" | "shoulder" | "low";

export function seasonOf(country: string, isoDate: string): Season {
  const m = Number(isoDate.slice(5, 7));
  const s = SEASONS[country];
  if (!s) return "shoulder";
  return s.peak.includes(m) ? "peak" : s.low.includes(m) ? "low" : "shoulder";
}

export const SEASON_FACTOR: Record<Season, { hotel: number; flight: number }> = {
  peak: { hotel: 1.25, flight: 1.15 }, shoulder: { hotel: 1, flight: 1 }, low: { hotel: 0.85, flight: 0.9 },
};

export function lowMonths(country: string): number[] {
  return SEASONS[country]?.low ?? [];
}

/** Meals and incidentals, EUR per person per day, mid-range. */
export function dailySpendEur(p: Place): number {
  return Math.round(p.hotel3Star * 0.45 + 12);
}

/** A city on a suggested route through a country. */
export interface RouteCity {
  code: string;
  airport: string; // the city whose airport it uses, itself when it has one
  longest?: boolean; // stay longest here instead of in the first city
  onTheWay?: boolean; // never the last city, because the flight home would be awkward
}
/** A country offered as a "whole country" trip. The list is in country-trips.ts. */
export interface CountryTrip {
  code: string; // ISO-2
  name: string; // in the visitor's language, like the cities
  cities: Array<RouteCity & { name: string }>;
}

/** Splits the nights across a country's suggested cities. Leaves out cities that share an airport with the start of the trip. */
export function suggestStops(route: RouteCity[], days: number, origin?: string): Array<{ code: string; nights: number }> {
  const nights = Math.max(1, days - 1);
  const all = route.filter((c) => c.airport !== origin);
  const cities = all.slice(0, nights >= 9 ? 3 : nights >= 5 ? 2 : 1);
  if (cities.at(-1)?.onTheWay) cities.splice(-1, 1, ...all.slice(cities.length).filter((c) => !c.onTheWay).slice(0, 1));
  if (!cities.length) return [];
  const longest = Math.max(0, cities.findIndex((c) => c.longest));
  const weights = cities.map((_, i) => (i === longest ? 1.4 : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  const split = weights.map((w) => Math.max(2, Math.floor((nights * w) / total)));
  let diff = nights - split.reduce((a, b) => a + b, 0);
  for (let i = 0; diff !== 0 && i < 50; i++) {
    const k = (longest + i) % split.length;
    if (diff > 0) { split[k]++; diff--; } else if (split[k] > 2) { split[k]--; diff++; }
  }
  return cities.map((c, i) => ({ code: c.code, nights: split[i] }));
}

/** Only the cities in this file, for browser code. Server code uses the one in world.ts, which knows them all. */
export function findPlace(code: string): Place | undefined {
  const c = code.trim().toUpperCase();
  const alias: Record<string, string> = { LHR: "LON", LGW: "LON", CDG: "PAR", ORY: "PAR", FCO: "ROM", HND: "TYO", NRT: "TYO", GRU: "SAO", GIG: "RIO", JFK: "NYC", EWR: "NYC", SAW: "IST" };
  return PLACES.find((p) => p.code === (alias[c] ?? c));
}

export function distanceKm(a: Pick<Place, "lat" | "lon">, b: Pick<Place, "lat" | "lon">): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
