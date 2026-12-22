import BlueprintView from "@/components/BlueprintView";
import MaskedPreview from "@/components/MaskedPreview";
import { freeInsights, fullInsights } from "@/lib/insights";
import { pageMeta } from "@/lib/seo";
import { solve } from "@/lib/solver";
import { normalizeCheck } from "@/lib/trip";
import type { BudgetCheckInput } from "@/lib/types";

export const metadata = pageMeta("/sample", {
  title: "Sample trip plan: Lisbon to Japan for €4,200 · Travelfolio",
  description: "See an example Travelfolio Blueprint: 10 nights in Tokyo and Kyoto in Premium Economy under a €4,200 cap, with flights, stays, trains and sights costed line by line.",
});

const SAMPLE: BudgetCheckInput = normalizeCheck({
  origin: "LIS", destination: "TYO", tripType: "country", country: "JP", stops: [], flightPattern: "open_jaw",
  extras: { insurance: true, dailySpend: false, seats: false },
  departDate: "2027-04-12", days: 11, flexDays: 3,
  cabin: "premium_economy", adults: 1, childAges: [], rooms: 1, budget: 4200, currency: "EUR",
  hotelStars: 3, routing: "flexible", holidayTypes: ["cultural", "city"], reason: "holiday",
});

export default async function SamplePage() {
  const r = await solve(SAMPLE, { email: "x@x.x", name: "Sample", nationality: "Portugal", bags: 1, fareFlex: "nonrefundable", maxStops: 1, minLayoverHours: 1.5, neighbourhood: "rail", ground: ["public"], country: "ZA", priority: "cabin" }, "full", true);
  const flights = r.options[0]?.lines.find((l) => l.category === "flights")?.amount ?? 0;
  const free = freeInsights(SAMPLE, flights);
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand">Illustrative example</p>
      <h1 className="mb-2 text-3xl font-bold">Sample budget breakdown</h1>
      <p className="mb-6 max-w-2xl text-sm text-slate-600">1 traveller, Lisbon to Japan for 10 nights (Tokyo, then Kyoto), flying into Tokyo and home from Osaka, Premium Economy, travel insurance included, hard cap of €4,200. Numbers are estimates to show the format; a paid Blueprint is checked automatically and labels which prices are live.</p>
      <h2 className="mb-3 text-xl font-bold">1. The free preview you see before buying</h2>
      <MaskedPreview check={SAMPLE} options={r.options} insights={free} />
      <h2 className="mt-12 mb-3 text-xl font-bold">2. The full Blueprint you unlock</h2>
      <BlueprintView check={SAMPLE} options={r.options} insights={[...free, ...fullInsights(SAMPLE, r.options[0])]} />
    </div>
  );
}
