/** The example trip on the home page and on /sample. Always our own estimates, so it never asks a supplier. */
import { basicDraft } from "./ai";
import { solve } from "./solver";
import { normalizeCheck } from "./trip";
import type { BlueprintDetails, BudgetCheckInput } from "./types";

/** The next 12 April that is at least a month away, so the example never lies in the past. Worked out when the site is built. */
const built = new Date(Date.now() + 30 * 864e5);
const year = built.getUTCFullYear() + (built.toISOString().slice(5, 10) > "04-12" ? 1 : 0);

export const SAMPLE: BudgetCheckInput = normalizeCheck({
  origin: "LIS", destination: "TYO", tripType: "country", country: "JP", stops: [], flightPattern: "open_jaw",
  extras: { insurance: true, dailySpend: false, seats: false },
  departDate: `${year}-04-12`, days: 11, flexDays: 3,
  cabin: "premium_economy", adults: 1, childAges: [], rooms: 1, budget: 4200, currency: "EUR",
  hotelStars: 3, routing: "flexible", holidayTypes: ["cultural", "city"], reason: "holiday",
});

const DETAILS: BlueprintDetails = { email: "x@x.x", name: "Sample", nationality: "Portugal", bags: 1, fareFlex: "nonrefundable", maxStops: 1, minLayoverHours: 1.5, neighbourhood: "rail", ground: ["public"], country: "ZA", priority: "cabin" };

export async function sampleTrip() {
  const { options } = await solve(SAMPLE, DETAILS, "full", true);
  return { options, days: options[0] ? basicDraft(SAMPLE, DETAILS, options[0]).days : [] };
}
