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

export function findPlace(code: string): Place | undefined {
  const c = code.trim().toUpperCase();
  const alias: Record<string, string> = { LHR: "LON", LGW: "LON", CDG: "PAR", ORY: "PAR", FCO: "ROM", HND: "TYO", NRT: "TYO", GRU: "SAO", GIG: "RIO", JFK: "NYC", EWR: "NYC", SAW: "IST" };
  return PLACES.find((p) => p.code === (alias[c] ?? c));
}

export function distanceKm(a: Place, b: Place): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
