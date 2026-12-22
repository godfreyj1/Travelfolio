import { fmt } from "@/lib/currency";
import { findPlace } from "@/lib/places";
import { CABIN_LABEL } from "@/lib/solver";
import { legSummary } from "@/lib/timefmt";
import type { BudgetCheckInput, Insight, PlanOption } from "@/lib/types";
import InsightList from "./InsightList";

const city = (code: string) => findPlace(code)?.city ?? code;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/**
 * Free preview of the Blueprint: real numbers and the shape of each option,
 * with airline, flight numbers, hotel names and booking links held back
 * until purchase.
 */
export default function MaskedPreview({ check, options, insights = [] }: { check: BudgetCheckInput; options: PlanOption[]; insights?: Insight[] }) {
  const c = check.currency;
  if (!options.length) {
    return <div className="card text-sm">We couldn&apos;t find flights for this trip that meet your routing rules. Try flexible routing, a different flight pattern or other dates.</div>;
  }
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        {options.map((o) => {
          const amt = (cat: string) => o.lines.find((l) => l.category === cat)?.amount ?? 0;
          const cabin = o.flight.cabinOut === o.flight.cabinBack ? CABIN_LABEL[o.flight.cabinOut] : `${CABIN_LABEL[o.flight.cabinOut]} out, ${CABIN_LABEL[o.flight.cabinBack]} home`;
          const nights = o.hotels.reduce((s, h) => s + h.nights, 0);
          return (
            <section key={o.key} className={`card flex flex-col ${o.key === "balanced" ? "border-brand ring-2 ring-brand/20" : ""}`}>
              <h3 className="font-semibold">{o.title}</h3>
              <p className="mt-1 font-mono text-2xl font-bold text-brand">{fmt(o.total, c)}</p>
              <p className={`text-xs ${o.underCapBy >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                {fmt(Math.abs(o.underCapBy), c)} {o.underCapBy >= 0 ? "under" : "over"} your cap
              </p>

              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="flex justify-between font-semibold"><span>{o.flight.legs.length} flights · {cabin}</span><span className="font-mono">{fmt(amt("flights"), c)}</span></dt>
                  {o.flight.legs.map((l, i) => (
                    <dd key={i} className="text-xs text-slate-600"><b>{city(l.from)} → {city(l.to)}</b>: {legSummary(l.times, false)}</dd>
                  ))}
                  <dd className="text-xs text-slate-600">{o.flight.bagsIncluded ? `${o.flight.bagsIncluded} checked bag included` : "Checked bag added to the price"}</dd>
                </div>
                <div>
                  <dt className="flex justify-between font-semibold"><span>Stay · {o.hotels[0].stars}-star, {nights} nights</span><span className="font-mono">{fmt(amt("lodging"), c)}</span></dt>
                  {o.hotels.map((h) => (
                    <dd key={h.city} className="text-xs text-slate-600">{o.hotels.length > 1 ? <b>{h.city} ({h.nights}n): </b> : null}{cap(h.proximity)}</dd>
                  ))}
                </div>
                {o.hops.length > 0 && (
                  <div>
                    <dt className="flex justify-between font-semibold"><span>Between cities</span><span className="font-mono">{fmt(amt("intercity"), c)}</span></dt>
                    {o.hops.map((h, i) => (
                      <dd key={i} className="text-xs text-slate-600">{h.mode === "rail" ? "Train" : h.mode === "coach" ? "Coach" : "Short flight"} {city(h.from)} → {city(h.to)}, about {Math.max(1, Math.round(h.minutes / 60))}h</dd>
                    ))}
                  </div>
                )}
                {o.car && (
                  <div>
                    <dt className="flex justify-between font-semibold"><span>Car hire · {o.car.days} days</span><span className="font-mono">{fmt(amt("car"), c)}</span></dt>
                    <dd className="text-xs text-slate-600">{o.car.label}</dd>
                  </div>
                )}
                <div>
                  <dt className="flex justify-between font-semibold"><span>Getting around</span><span className="font-mono">{fmt(amt("transport"), c)}</span></dt>
                  <dd className="text-xs text-slate-600">{o.transfer.label}</dd>
                </div>
                <div>
                  <dt className="flex justify-between font-semibold"><span>Sightseeing</span><span className="font-mono">{fmt(amt("sightseeing"), c)}</span></dt>
                  <dd className="text-xs text-slate-600">{o.activities.length ? `${o.activities.length} pre-booked experience${o.activities.length > 1 ? "s" : ""} matched to your trip` : "Free walks, parks and markets"}</dd>
                </div>
                {amt("extras") > 0 && (
                  <div>
                    <dt className="flex justify-between font-semibold"><span>Extras you included</span><span className="font-mono">{fmt(amt("extras"), c)}</span></dt>
                  </div>
                )}
                <div>
                  <dt className="flex justify-between font-semibold"><span>FX & price buffer</span><span className="font-mono">{fmt(amt("buffer"), c)}</span></dt>
                </div>
              </dl>
            </section>
          );
        })}
      </div>
      <InsightList insights={insights} title="Tips for your dates" />
      <p className="rounded-xl bg-brand-mist px-4 py-3 text-xs text-slate-700">
        Airlines, flight numbers and exact times, hotel names, the day-by-day plan, money and safety notes, and every booking link unlock when you buy the Blueprint. Times shown are approximate. Your final Blueprint is refined with the details you give below and checked by a travel researcher.
      </p>
    </div>
  );
}
