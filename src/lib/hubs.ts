/** Which larger airport travellers from smaller cities connect through. Used for estimates: live fares come with their own connections. */
import { distanceKm, type Place } from "./places";
import type { BudgetCheckInput } from "./types";
import { bigAirport, findPlace } from "./world";

const HUBS: Record<string, string[]> = { ZA: ["JNB", "CPT"], PT: ["LIS", "OPO"], AU: ["SYD", "MEL", "BNE", "PER", "ADL"], BR: ["SAO", "RIO"] };

/** Long flights from other cities that we know exist (Durban: flightconnections.com; Brazil: TAP's cities, presstur.com; December 2026). */
const DIRECT: Record<string, string[]> = {
  DUR: ["DXB", "ADD", "HRE"],
  ...Object.fromEntries("BSB CNF SSA REC FOR NAT BEL MCZ POA FLN MAO CWB SLZ".split(" ").map((c) => [c, ["LIS"]])),
};

/** Whether airlines are likely to fly from a smaller city straight to the other place. On the safe side: live fares may show more. */
function likelyDirect(home: Place, far: Place): boolean {
  const km = distanceKm(home, far);
  if (DIRECT[home.code]?.includes(far.code)) return true;
  // Brasília is a crossroads inside Brazil, but has few flights abroad.
  if (home.country === "BR" && far.country === "BR" && [home.code, far.code].includes("BSB")) return bigAirport(home) && bigAirport(far);
  if (home.country === far.country) return HUBS[home.country].includes(far.code) || (km < 1500 && bigAirport(home) && bigAirport(far)) || (home.country === "PT" && km < 700);
  // Faro, Funchal and Ponta Delgada have flights to much of Europe (not to Africa, south of 36°).
  return home.country === "PT" && bigAirport(home) && bigAirport(far) && km < 3000 && far.lat > 36 && far.lon > -12;
}

/** The airport to connect through between a home city and the place visited, or nothing when no extra flight is needed. */
export function hubFor(home: Place, far: Place): Place | undefined {
  const hubs = HUBS[home.country];
  if (!hubs || hubs.includes(home.code) || likelyDirect(home, far)) return undefined;
  // Lisbon, Johannesburg and São Paulo have far more flights than Porto, Cape Town and Rio, so a small detour doesn't rule them out.
  const main = home.country === "AU" ? "" : hubs[0];
  const detour = (h: Place) => (distanceKm(home, h) + distanceKm(h, far)) * (h.code === main ? 0.9 : 1);
  return hubs.map((c) => findPlace(c)!).reduce((a, b) => (detour(b) < detour(a) ? b : a));
}

/** The connection on the way out, for a whole trip. */
export function tripHub(check: BudgetCheckInput): { home: Place; far: Place; hub: Place } | undefined {
  const home = findPlace(check.origin);
  const stop = findPlace(check.stops?.[0]?.code ?? check.destination);
  const far = stop && findPlace(stop.airportCode ?? stop.code);
  const hub = home && far && hubFor(home, far);
  return hub && { home, far, hub };
}
