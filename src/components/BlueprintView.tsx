import { fmt } from "@/lib/currency";
import { CABIN_LABEL } from "@/lib/solver";
import type { BudgetCheckInput, DayPlan, EntryNotes, Insight, PartCheck, PlanOption } from "@/lib/types";
import CheckList from "./CheckList";
import { patternLabel, routeLine, tripTitle } from "@/lib/trip";
import InsightList from "./InsightList";
import { findPlace } from "@/lib/places";
import { legSummary } from "@/lib/timefmt";

const CATS: Array<[PlanOption["lines"][number]["category"], string]> = [
  ["flights", "Flights + bags"], ["lodging", "Lodging (taxes incl.)"], ["intercity", "Between cities"], ["car", "Car hire"], ["transport", "Airport & local transport"],
  ["sightseeing", "Sightseeing & timed tickets"], ["extras", "Extras you included"], ["buffer", "Contingency & FX buffer"],
];

function summary(checks: PartCheck[]) {
  const priced = checks.filter((c) => c.status === "live" || c.status === "estimate");
  if (!priced.length) return "Prices are estimates. Confirm each one on its booking link before you pay.";
  const live = priced.filter((c) => c.status === "live").map((c) => c.part.toLowerCase());
  if (live.length === priced.length) return "Every price below came from a live supplier feed when this Blueprint was built. Prices can change until you book.";
  return live.length
    ? `Live prices: ${live.join(", ")}. Everything else is an estimate; confirm it on the booking link before you pay.`
    : "Prices are estimates. Confirm each one on its booking link before you pay.";
}

export default function BlueprintView({ check, options, itinerary, entry, checks = [], insights = [] }: {
  check: BudgetCheckInput; options: PlanOption[]; itinerary?: DayPlan[]; entry?: EntryNotes; checks?: PartCheck[]; insights?: Insight[];
}) {
  const c = check.currency;
  const city = (code: string) => findPlace(code)?.city ?? code;
  const cabin = check.returnCabin && check.returnCabin !== check.cabin
    ? `${CABIN_LABEL[check.cabin]} out / ${CABIN_LABEL[check.returnCabin]} home` : CABIN_LABEL[check.cabin];
  const recommended = options[0];
  const legs = recommended?.flight.legs ?? [];
  // A flight is "named" only when a live supplier gave real airlines and flight numbers.
  const named = Boolean(recommended && !recommended.flight.source.startsWith("estimate") && legs.some((l) => l.flights?.length));
  // Google fills one-way and return searches from text but not multi-city, so those get one link per leg.
  const isReturn = legs.length === 2 && legs[0].from === legs[1].to && legs[0].to === legs[1].from;
  const perLegLinks = legs.length > 1 && !isReturn;
  const cats = CATS.filter(([cat]) => options.some((o) => o.lines.some((l) => l.category === cat)));
  const route = routeLine(check);

  return (
    <div className="space-y-8">
      <div className="card bg-brand-soft/50">
        <p className="text-sm text-slate-600">
          {check.adults} adult{check.adults > 1 ? "s" : ""}{check.childAges.length ? ` + ${check.childAges.length} child${check.childAges.length > 1 ? "ren" : ""}` : ""} ·{" "}
          {tripTitle(check)} · {check.days - 1} nights / {check.days} days · {cabin} · {patternLabel(check)} · departs {check.departDate}
        </p>
        {route && <p className="mt-1 text-sm font-semibold text-slate-700">Route: {route}</p>}
        <p className="mt-1 text-lg font-semibold">Hard budget ceiling: {fmt(check.budget, c)}</p>
        <p className="mt-1 text-xs text-slate-500">
          {summary(checks)}
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-xl font-bold">Budget trade-off sheet</h2>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-brand-mist text-left">
              <tr>
                <th className="p-3">Budget category</th>
                {options.map((o) => <th key={o.key} className="p-3">{o.title}</th>)}
              </tr>
            </thead>
            <tbody>
              {cats.map(([cat, label]) => (
                <tr key={cat} className="border-t align-top">
                  <th className="p-3 text-left font-semibold">{label}</th>
                  {options.map((o) => {
                    const l = o.lines.find((x) => x.category === cat) ?? { amount: 0, detail: "Not included", url: undefined };
                    return (
                      <td key={o.key} className="p-3">
                        <span className="font-mono font-semibold">{fmt(l.amount, c)}</span>
                        {l.detail && <span className="block text-xs text-slate-600">{l.detail}</span>}
                        {l.url && <a href={l.url} target="_blank" rel="noopener noreferrer sponsored" className="text-xs font-semibold text-brand underline">Book / check price</a>}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr className="border-t bg-brand-soft/50">
                <th className="p-3 text-left">Total all-in estimate</th>
                {options.map((o) => (
                  <td key={o.key} className="p-3 font-mono font-bold">
                    {fmt(o.total, c)}{" "}
                    <span className={`text-xs font-normal ${o.underCapBy >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                      ({fmt(Math.abs(o.underCapBy), c)} {o.underCapBy >= 0 ? "under" : "over"} cap)
                    </span>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {recommended && (
        <section className="grid gap-5 md:grid-cols-2">
          <div className="card">
            <h3 className="font-semibold">Flight &amp; baggage card</h3>
            {named ? (
              <p className="mt-2 text-sm font-semibold">{recommended.flight.carrier}</p>
            ) : (
              <p className="mt-2 rounded bg-amber-50 p-2 text-xs text-amber-900">
                No airline is named yet: live airline data wasn&apos;t available when this plan was built, so the fare is an estimate.
                Use the links below to pick a flight that matches these times and stops.
              </p>
            )}
            <ol className="mt-2 space-y-2">
              {recommended.flight.legs.map((l, i) => (
                <li key={i} className="text-sm text-slate-600">
                  <b>{city(l.from)} → {city(l.to)}</b> ({CABIN_LABEL[l.cabin]}): {legSummary(l.times, true)}
                  {l.flights?.length ? (
                    <ul className="mt-1 space-y-0.5">
                      {l.flights.map((f, j) => (
                        <li key={j} className="text-xs text-slate-700">
                          <span className="font-mono font-semibold">{f.flightNumber}</span> {f.airline}
                          {f.operatedBy && <span className="text-slate-500"> (operated by {f.operatedBy})</span>} · {f.from} {f.departAt.slice(11)} → {f.to} {f.arriveAt.slice(11)}
                          {f.arriveAt.slice(0, 10) !== f.departAt.slice(0, 10) && <span> (+1)</span>}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="block text-xs text-slate-500">{l.summary}</span>
                  )}
                  {perLegLinks && l.searchUrl && (
                    <a href={l.searchUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand underline">
                      {l.flights?.length ? `Find ${l.flights.map((f) => f.flightNumber).join(" + ")}` : "Find this flight"}
                    </a>
                  )}
                </li>
              ))}
            </ol>
            <p className="mt-2 text-xs text-slate-600">
              Checked bags included: {recommended.flight.bagsIncluded} · extra bag ≈ {fmt(recommended.flight.bagFeeEach, c)} per flight ·{" "}
              {recommended.flight.refundable ? "refundable" : "non-refundable, change fees apply"}
            </p>
            {named && (
              <p className="mt-1 text-xs text-slate-500">
                The search opens pre-filled with your route and dates. Pick the flight numbers above, then book with the airline or the agent Google lists.
              </p>
            )}
            {!perLegLinks && <a href={recommended.flight.bookingUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-semibold text-brand underline">{named ? "Find these flights" : "Open flight search"}</a>}
          </div>
          <div className="card">
            <h3 className="font-semibold">Stays &amp; getting around</h3>
            <ul className="mt-2 space-y-2">
              {recommended.hotels.map((h) => (
                <li key={h.city + h.checkin} className="text-sm text-slate-600">
                  <b>{h.city}</b>, {h.nights} night{h.nights > 1 ? "s" : ""} from {h.checkin}: {h.name}, {h.area}. {h.proximity[0].toUpperCase() + h.proximity.slice(1)}.{" "}
                  <a href={h.bookingUrl} target="_blank" rel="noopener noreferrer sponsored" className="text-xs font-semibold text-brand underline">Find hotels</a>
                </li>
              ))}
            </ul>
            {recommended.hops.length > 0 && (
              <ul className="mt-3 space-y-1 border-t pt-3">
                {recommended.hops.map((h, i) => (
                  <li key={i} className="text-sm text-slate-600">
                    {h.date}: {h.label}, about {Math.max(1, Math.round(h.minutes / 60))}h, ≈ {fmt(h.price, c)}{" "}
                    {h.bookingUrl && <a href={h.bookingUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand underline">Compare options</a>}
                  </li>
                ))}
              </ul>
            )}
            {recommended.car && (
              <p className="mt-3 border-t pt-3 text-sm text-slate-600">
                <b>Hire car:</b> {recommended.car.label}. {recommended.car.breakdown}.{" "}
                <a href={recommended.car.bookingUrl} target="_blank" rel="noopener noreferrer sponsored" className="text-xs font-semibold text-brand underline">Compare car hire</a>
              </p>
            )}
            <p className="mt-3 border-t pt-3 text-sm">{recommended.transfer.label}</p>
            <p className="text-sm text-slate-600">Estimated airport to hotel: ~{recommended.transfer.minutes} minutes</p>
            {recommended.transfer.bookingUrl && (
              <a href={recommended.transfer.bookingUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm font-semibold text-brand underline">Route on map</a>
            )}
          </div>
        </section>
      )}

      {itinerary && itinerary.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">Day-by-day plan</h2>
          <ol className="grid gap-3 md:grid-cols-2">
            {itinerary.map((d) => (
              <li key={d.day} className="card">
                <p className="text-xs font-semibold uppercase text-brand">Day {d.day}{d.city ? ` · ${d.city}` : ""}</p>
                <p className="font-semibold">{d.title}</p>
                <dl className="mt-2 space-y-1 text-sm text-slate-700">
                  <div><dt className="inline font-semibold">Morning: </dt><dd className="inline">{d.morning}</dd></div>
                  <div><dt className="inline font-semibold">Afternoon: </dt><dd className="inline">{d.afternoon}</dd></div>
                  <div><dt className="inline font-semibold">Evening: </dt><dd className="inline">{d.evening}</dd></div>
                </dl>
                {d.advanceBooking.length > 0 && <p className="mt-2 text-xs font-semibold text-accent">Book ahead: {d.advanceBooking.join(", ")}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}

      {recommended && recommended.activities.some((a) => a.leadTimeWarning) && (
        <section className="card border-accent/40">
          <h3 className="font-semibold">Booking lead-time warnings</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {recommended.activities.filter((a) => a.leadTimeWarning).map((a) => (
              <li key={a.id}><a href={a.bookingUrl} target="_blank" rel="noopener noreferrer sponsored" className="font-semibold text-brand underline">{a.title}</a>: {a.leadTimeWarning}</li>
            ))}
          </ul>
        </section>
      )}

      <CheckList checks={checks} />

      <InsightList insights={insights} title="Money, watch-outs and what to do if plans change" />

      {entry && (
        <section className="card">
          <h3 className="font-semibold">Entry &amp; transit compliance</h3>
          <dl className="mt-2 grid gap-2 text-sm md:grid-cols-2">
            <div><dt className="font-semibold">Passport validity</dt><dd className="text-slate-700">{entry.passportValidity}</dd></div>
            <div><dt className="font-semibold">Visa</dt><dd className="text-slate-700">{entry.visa}</dd></div>
            <div><dt className="font-semibold">Transit at layover hubs</dt><dd className="text-slate-700">{entry.transit}</dd></div>
            <div><dt className="font-semibold">Tourist tax</dt><dd className="text-slate-700">{entry.touristTax}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-slate-500">Always confirm entry rules with the official government or airline source before you travel.</p>
        </section>
      )}
    </div>
  );
}
