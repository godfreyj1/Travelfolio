import { fmt } from "@/lib/currency";
import { CABIN_LABEL } from "@/lib/solver";
import type { BudgetCheckInput, DayPlan, EntryNotes, PlanOption } from "@/lib/types";
import { findPlace } from "@/lib/places";
import { legSummary } from "@/lib/timefmt";

const CATS: Array<[PlanOption["lines"][number]["category"], string]> = [
  ["flights", "Flights + bags"], ["lodging", "Lodging (taxes incl.)"], ["transport", "Airport & city transport"],
  ["sightseeing", "Sightseeing & timed tickets"], ["buffer", "Contingency & FX buffer"],
];

export default function BlueprintView({ check, options, itinerary, entry, verifiedAt }: {
  check: BudgetCheckInput; options: PlanOption[]; itinerary?: DayPlan[]; entry?: EntryNotes; verifiedAt?: string;
}) {
  const c = check.currency;
  const city = (code: string) => findPlace(code)?.city ?? code;
  const cabin = check.returnCabin && check.returnCabin !== check.cabin
    ? `${CABIN_LABEL[check.cabin]} out / ${CABIN_LABEL[check.returnCabin]} back` : CABIN_LABEL[check.cabin];
  const recommended = options[0];

  return (
    <div className="space-y-8">
      <div className="card bg-sand/50">
        <p className="text-sm text-slate-600">
          {check.adults} adult{check.adults > 1 ? "s" : ""}{check.childAges.length ? ` + ${check.childAges.length} child${check.childAges.length > 1 ? "ren" : ""}` : ""} ·{" "}
          {city(check.origin)} → {city(check.destination)} · {check.days - 1} nights / {check.days} days · {cabin} · departs {check.departDate}
        </p>
        <p className="mt-1 text-lg font-semibold">Hard budget ceiling: {fmt(check.budget, c)}</p>
        <p className="mt-1 text-xs text-slate-500">
          {verifiedAt ? `Prices last verified ${new Date(verifiedAt).toUTCString()}. Fares can change; book within 24–48 hours.` : "Prices not yet verified by a researcher."}
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-xl font-bold">Budget trade-off sheet</h2>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-mist text-left">
              <tr>
                <th className="p-3">Budget category</th>
                {options.map((o) => <th key={o.key} className="p-3">{o.title}</th>)}
              </tr>
            </thead>
            <tbody>
              {CATS.map(([cat, label]) => (
                <tr key={cat} className="border-t align-top">
                  <th className="p-3 text-left font-semibold">{label}</th>
                  {options.map((o) => {
                    const l = o.lines.find((x) => x.category === cat)!;
                    return (
                      <td key={o.key} className="p-3">
                        <span className="font-mono font-semibold">{fmt(l.amount, c)}</span>
                        {l.detail && <span className="block text-xs text-slate-600">{l.detail}</span>}
                        {l.url && <a href={l.url} target="_blank" rel="noopener noreferrer sponsored" className="text-xs font-semibold text-sea underline">Book / check price</a>}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr className="border-t bg-sand/50">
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
            <p className="mt-2 text-sm">{recommended.flight.carrier}</p>
            <p className="text-sm text-slate-600">Out: {legSummary(recommended.flight.outTimes, true)}</p>
            <p className="text-xs text-slate-500">{recommended.flight.outbound}</p>
            <p className="mt-1 text-sm text-slate-600">Back: {legSummary(recommended.flight.backTimes, true)}</p>
            <p className="text-xs text-slate-500">{recommended.flight.inbound}</p>
            <p className="mt-2 text-xs text-slate-600">
              Checked bags included: {recommended.flight.bagsIncluded} · extra bag ≈ {fmt(recommended.flight.bagFeeEach, c)} each way ·{" "}
              {recommended.flight.refundable ? "refundable" : "non-refundable, change fees apply"}
            </p>
            <a href={recommended.flight.bookingUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-semibold text-sea underline">Open flight search</a>
          </div>
          <div className="card">
            <h3 className="font-semibold">Transfer &amp; arrival card</h3>
            <p className="mt-2 text-sm">{recommended.transfer.label}</p>
            <p className="text-sm text-slate-600">Estimated airport to hotel: ~{recommended.transfer.minutes} minutes</p>
            <p className="text-sm text-slate-600">Stay: {recommended.hotel.name}, {recommended.hotel.area}</p>
            <p className="text-sm text-slate-600">Location: {recommended.hotel.proximity}</p>
            {recommended.transfer.bookingUrl && (
              <a href={recommended.transfer.bookingUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-semibold text-sea underline">Route on map</a>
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
                <p className="text-xs font-semibold uppercase text-sea">Day {d.day}</p>
                <p className="font-semibold">{d.title}</p>
                <dl className="mt-2 space-y-1 text-sm text-slate-700">
                  <div><dt className="inline font-semibold">Morning: </dt><dd className="inline">{d.morning}</dd></div>
                  <div><dt className="inline font-semibold">Afternoon: </dt><dd className="inline">{d.afternoon}</dd></div>
                  <div><dt className="inline font-semibold">Evening: </dt><dd className="inline">{d.evening}</dd></div>
                </dl>
                {d.advanceBooking.length > 0 && <p className="mt-2 text-xs font-semibold text-coral">Book ahead: {d.advanceBooking.join(", ")}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}

      {recommended && recommended.activities.some((a) => a.leadTimeWarning) && (
        <section className="card border-coral/40">
          <h3 className="font-semibold">Booking lead-time warnings</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {recommended.activities.filter((a) => a.leadTimeWarning).map((a) => (
              <li key={a.id}><a href={a.bookingUrl} target="_blank" rel="noopener noreferrer sponsored" className="font-semibold text-sea underline">{a.title}</a>: {a.leadTimeWarning}</li>
            ))}
          </ul>
        </section>
      )}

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
