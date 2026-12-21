import BlueprintView from "@/components/BlueprintView";
import MaskedPreview from "@/components/MaskedPreview";
import { solve } from "@/lib/solver";
import type { BudgetCheckInput } from "@/lib/types";

export const metadata = { title: "Sample Blueprint · Travelfolio" };

const SAMPLE: BudgetCheckInput = {
  origin: "LIS", destination: "TYO", departDate: "2027-04-12", days: 8, flexDays: 0,
  cabin: "premium_economy", adults: 1, childAges: [], rooms: 1, budget: 3200, currency: "EUR",
  hotelStars: 3, routing: "flexible", holidayTypes: ["cultural", "city"], reason: "holiday",
};

export default async function SamplePage() {
  const r = await solve(SAMPLE, { email: "x@x.x", name: "Sample", nationality: "Portugal", bags: 1, fareFlex: "nonrefundable", maxStops: 1, minLayoverHours: 1.5, neighbourhood: "rail", ground: ["public"], priority: "cabin" }, "full", true);
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-sea">Illustrative example</p>
      <h1 className="mb-2 text-3xl font-bold">Sample budget breakdown</h1>
      <p className="mb-6 max-w-2xl text-sm text-slate-600">1 traveller, Lisbon to Tokyo, 7 nights, Premium Economy, hard cap of €3,200. Numbers are estimates to show the format; a paid Blueprint uses live prices checked by a researcher.</p>
      <h2 className="mb-3 text-xl font-bold">1. The free preview you see before buying</h2>
      <MaskedPreview check={SAMPLE} options={r.options} />
      <h2 className="mt-12 mb-3 text-xl font-bold">2. The full Blueprint you unlock</h2>
      <BlueprintView check={SAMPLE} options={r.options} />
    </div>
  );
}
