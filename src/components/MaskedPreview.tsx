import { fmt } from "@/lib/currency";
import { CABIN_LABEL } from "@/lib/solver";
import { legSummary } from "@/lib/timefmt";
import type { BudgetCheckInput, PlanOption } from "@/lib/types";

/**
 * Free preview of the Blueprint: real numbers and the shape of each option,
 * with airline, flight numbers, hotel names and booking links held back
 * until purchase.
 */
export default function MaskedPreview({ check, options }: { check: BudgetCheckInput; options: PlanOption[] }) {
  const c = check.currency;
  if (!options.length) {
    return <div className="card text-sm">We couldn&apos;t find flights on this route that meet your routing rules. Try flexible routing or different dates.</div>;
  }
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        {options.map((o) => {
          const amt = (cat: string) => o.lines.find((l) => l.category === cat)?.amount ?? 0;
          const cabin = o.flight.cabinOut === o.flight.cabinBack ? CABIN_LABEL[o.flight.cabinOut] : `${CABIN_LABEL[o.flight.cabinOut]} out, ${CABIN_LABEL[o.flight.cabinBack]} back`;
          return (
            <section key={o.key} className={`card flex flex-col ${o.key === "balanced" ? "border-sea ring-2 ring-sea/20" : ""}`}>
              <h3 className="font-semibold">{o.title}</h3>
              <p className="mt-1 font-mono text-2xl font-bold text-sea">{fmt(o.total, c)}</p>
              <p className={`text-xs ${o.underCapBy >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                {fmt(Math.abs(o.underCapBy), c)} {o.underCapBy >= 0 ? "under" : "over"} your cap
              </p>

              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="flex justify-between font-semibold"><span>Flights · {cabin}</span><span className="font-mono">{fmt(amt("flights"), c)}</span></dt>
                  <dd className="text-xs text-slate-600">Out: {legSummary(o.flight.outTimes, false)}</dd>
                  <dd className="text-xs text-slate-600">Back: {legSummary(o.flight.backTimes, false)}</dd>
                  <dd className="text-xs text-slate-600">{o.flight.bagsIncluded ? `${o.flight.bagsIncluded} checked bag included` : "Checked bag added to the price"}</dd>
                </div>
                <div>
                  <dt className="flex justify-between font-semibold"><span>Stay · {o.hotel.stars}-star, {o.hotel.nights} nights</span><span className="font-mono">{fmt(amt("lodging"), c)}</span></dt>
                  <dd className="text-xs text-slate-600">{o.hotel.proximity[0].toUpperCase() + o.hotel.proximity.slice(1)}</dd>
                </div>
                <div>
                  <dt className="flex justify-between font-semibold"><span>Getting around</span><span className="font-mono">{fmt(amt("transport"), c)}</span></dt>
                  <dd className="text-xs text-slate-600">{o.transfer.label}</dd>
                </div>
                <div>
                  <dt className="flex justify-between font-semibold"><span>Sightseeing</span><span className="font-mono">{fmt(amt("sightseeing"), c)}</span></dt>
                  <dd className="text-xs text-slate-600">{o.activities.length ? `${o.activities.length} pre-booked experience${o.activities.length > 1 ? "s" : ""} matched to your trip` : "Free walks, parks and markets"}</dd>
                </div>
                <div>
                  <dt className="flex justify-between font-semibold"><span>FX & price buffer</span><span className="font-mono">{fmt(amt("buffer"), c)}</span></dt>
                </div>
              </dl>
            </section>
          );
        })}
      </div>
      <p className="rounded-xl bg-mist px-4 py-3 text-xs text-slate-700">
        Airline, flight numbers and exact times, hotel names, the day-by-day plan and every booking link unlock when you buy the Blueprint. Times shown are approximate. Your final Blueprint is refined with the details you give below and checked by a travel researcher.
      </p>
    </div>
  );
}
