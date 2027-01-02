import { translator } from "@/i18n";
import { sayer } from "@/i18n/stored";
import { dayMonthYear } from "@/lib/dates";
import { fmt } from "@/lib/currency";
import { levelText } from "@/lib/stay";
import type { Lang, Translate } from "@/lib/i18n";
import { CABIN_LABEL } from "@/lib/labels";
import type { BudgetCheckInput, DayPlan, EntryNotes, Insight, PartCheck, PlanLine, PlanOption } from "@/lib/types";
import { flightLinkText, itemsOf, type Item, stayLinkText, unitText } from "@/lib/breakdown";
import { HOP_LINK_TEXT, hopMinutes, hopUrl } from "@/lib/providers/hop-links";
import { flightLinks, isTestFlight } from "@/lib/providers/flight-links";
import { canBook } from "@/lib/flight-booking";
import { BookFlightsButton } from "./FlightBooking";
import CheckList from "./CheckList";
import { patternLabel, routeLine, tripTitle } from "@/lib/trip";
import InsightList from "./InsightList";
import { findPlace } from "@/lib/world";
import { legSummary } from "@/lib/timefmt";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const CATS: Array<[PlanOption["lines"][number]["category"], string]> = [
  ["flights", "Flights + bags"], ["lodging", "Lodging (taxes incl.)"], ["intercity", "Between cities"], ["car", "Car hire"], ["transport", "Airport & local transport"],
  ["sightseeing", "Sightseeing & timed tickets"], ["extras", "Extras you included"], ["buffer", "Contingency & FX buffer"],
];

const LINK = "text-xs font-semibold text-brand underline";

/** Each part of an amount on its own row, with its price and its own link. */
function Items({ items, money, free }: { items: Item[]; money: (n: number) => string; free: string }) {
  return (
    <ul className="mt-2 space-y-2">
      {items.map((x, i) => (
        <li key={i} className="border-t border-slate-100 pt-2 text-xs text-slate-600">
          <span className="flex justify-between gap-3">
            <span className="font-semibold text-slate-700">{x.label}</span>
            {x.amount !== undefined && <span className="shrink-0 font-mono">{x.amount ? money(x.amount) : free}</span>}
          </span>
          {x.note && <span className="block">{x.note}</span>}
          {x.link && <a href={x.link.url} target="_blank" rel="noopener noreferrer sponsored" className={LINK}>{x.link.text}</a>}
        </li>
      ))}
    </ul>
  );
}

function summary(checks: PartCheck[], t: Translate) {
  const priced = checks.filter((c) => c.status === "live" || c.status === "estimate");
  if (!priced.length) return t("Prices are estimates. Confirm each one on its booking link before you pay.");
  const live = priced.filter((c) => c.status === "live").map((c) => t(c.part).toLowerCase());
  if (live.length === priced.length) return t("Every price below came from a live supplier feed when this Blueprint was built. Prices can change until you book.");
  return live.length
    ? t("Live prices: {parts}. Everything else is an estimate; confirm it on the booking link before you pay.", { parts: live.join(", ") })
    : t("Prices are estimates. Confirm each one on its booking link before you pay.");
}

export default function BlueprintView({ check, options, itinerary, entry, checks = [], insights = [], lang = "en", flightsHere }: {
  check: BudgetCheckInput; options: PlanOption[]; itinerary?: DayPlan[]; entry?: EntryNotes; checks?: PartCheck[]; insights?: Insight[]; lang?: Lang;
  /** While we test booking flights ourselves: our own button instead of links to other sites. `open` is false once they are booked. */
  flightsHere?: { orderId: string; open: boolean };
}) {
  const t = translator(lang);
  const say = sayer(lang);
  const c = check.currency;
  const money = (n: number) => fmt(n, c, lang);
  const city = (code: string) => t(findPlace(code)?.city ?? code);
  const cabin = check.returnCabin && check.returnCabin !== check.cabin
    ? t("{out} out, {home} home", { out: t(CABIN_LABEL[check.cabin]), home: t(CABIN_LABEL[check.returnCabin]) }) : t(CABIN_LABEL[check.cabin]);
  const recommended = options[0];
  const legs = recommended?.flight.legs ?? [];
  // A flight is "named" only when a live supplier gave real airlines and flight numbers.
  const named = Boolean(recommended && !recommended.flight.source.startsWith("estimate") && legs.some((l) => l.flights?.length));
  const test = Boolean(recommended && isTestFlight(recommended.flight));
  const ours = (o: PlanOption) => Boolean(flightsHere && o.flight.source.startsWith("duffel"));
  const links = recommended && !check.ownFlights && !ours(recommended) ? flightLinks(check, recommended.flight) : [];
  const words = { t, say, money };
  const transportLine = recommended?.lines.find((l) => l.category === "transport");
  const transport = transportLine && itemsOf(check, recommended, transportLine, words);
  const cats = CATS.filter(([cat]) => options.some((o) => o.lines.some((l) => l.category === cat)));
  const route = routeLine(check, t);

  return (
    <div className="space-y-8">
      <div className="card bg-brand-soft/50">
        <p className="text-sm text-slate-600">
          {t(check.adults > 1 ? "{n} adults" : "{n} adult", { n: check.adults })}{check.childAges.length ? ` + ${t(check.childAges.length > 1 ? "{n} children" : "{n} child", { n: check.childAges.length })}` : ""} ·{" "}
          {tripTitle(check, t)} · {t("{n} nights", { n: check.days - 1 })} / {t("{n} days", { n: check.days })} · {check.ownFlights ? "" : `${cabin} · `}{patternLabel(check, t)} · {t(check.ownFlights ? "lands" : "departs")} {dayMonthYear(check.departDate)}
        </p>
        {route && <p className="mt-1 text-sm font-semibold text-slate-700">{t("Route:")} {route}</p>}
        <p className="mt-1 text-lg font-semibold">{t("Hard budget ceiling:")} {money(check.budget)}</p>
        <p className="mt-1 text-xs text-slate-500">
          {summary(checks, t)}
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-xl font-bold">{t("Budget trade-off sheet")}</h2>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-brand-mist text-left">
              <tr>
                <th className="p-3">{t("Budget category")}</th>
                {options.map((o) => <th key={o.key} className="p-3">{say(o.title)}</th>)}
              </tr>
            </thead>
            <tbody>
              {cats.map(([cat, name]) => (
                <tr key={cat} className="border-t align-top">
                  <th className="p-3 text-left font-semibold">{t(name)}</th>
                  {options.map((o) => {
                    const l: PlanLine = o.lines.find((x) => x.category === cat) ?? { amount: 0, detail: "Not included", category: cat, label: name } satisfies PlanLine;
                    const here = cat === "flights" && ours(o);
                    const items = itemsOf(check, o, l, words)?.map((x) => (here ? { ...x, link: undefined } : x));
                    return (
                      <td key={o.key} className="p-3">
                        <span className="font-mono font-semibold">{money(l.amount)}</span>
                        {cat === "flights" && isTestFlight(o.flight) && <span className="block text-xs font-semibold text-amber-800">{t("Test flights, not on sale")}</span>}
                        {items && <Items items={items} money={money} free={t("Free")} />}
                        {!items && l.detail && <span className="block text-xs text-slate-600">{say(l.detail)}</span>}
                        {here && flightsHere!.open && (canBook(o) ? <BookFlightsButton orderId={flightsHere!.orderId} plan={o.key} /> : <span className="mt-2 block text-xs text-slate-600">{t("These flights are separate tickets, which we can't book for you yet.")}</span>)}
                        {!items && !here && l.url && <a href={l.url} target="_blank" rel="noopener noreferrer sponsored" className="text-xs font-semibold text-brand underline">{t("Book / check price")}</a>}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr className="border-t bg-brand-soft/50">
                <th className="p-3 text-left">{t("Total all-in estimate")}</th>
                {options.map((o) => (
                  <td key={o.key} className="p-3 font-mono font-bold">
                    {money(o.total)}{" "}
                    <span className={`text-xs font-normal ${o.underCapBy >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                      ({t(o.underCapBy >= 0 ? "{amount} under cap" : "{amount} over cap", { amount: money(Math.abs(o.underCapBy)) })})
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
          {!check.ownFlights && <div className="card">
            <h3 className="font-semibold">{t("Flight & baggage card")}</h3>
            {named ? (
              <p className="mt-2 text-sm font-semibold">{say(recommended.flight.carrier)}</p>
            ) : (
              <p className="mt-2 rounded bg-amber-50 p-2 text-xs text-amber-900">
                {t("No airline is named yet: live airline data wasn't available when this plan was built, so the fare is an estimate. Use the links below to pick a flight that matches these times and stops.")}
              </p>
            )}
            <ol className="mt-2 space-y-2">
              {recommended.flight.legs.map((l, i) => (
                <li key={i} className="text-sm text-slate-600">
                  <b>{city(l.from)} → {city(l.to)}</b> ({t(CABIN_LABEL[l.cabin])}): {legSummary(l.times, true, lang, t)}{l.via && ` · ${t("connects in {city}", { city: city(l.via) })}`}
                  {l.flights?.length ? (
                    <ul className="mt-1 space-y-0.5">
                      {l.flights.map((f, j) => (
                        <li key={j} className="text-xs text-slate-700">
                          <span className="font-mono font-semibold">{f.flightNumber}</span> {f.airline}
                          {f.operatedBy && <span className="text-slate-500"> ({t("operated by {airline}", { airline: f.operatedBy })})</span>} · {f.from} {f.departAt.slice(11)} → {f.to} {f.arriveAt.slice(11)}
                          {f.arriveAt.slice(0, 10) !== f.departAt.slice(0, 10) && <span> (+1)</span>}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="block text-xs text-slate-500">{say(l.summary)}</span>
                  )}
                  {links.filter((x) => links.length > 1 && x.legs.includes(l)).map((x) => <a key={x.url} href={x.url} target="_blank" rel="noopener noreferrer" className={LINK}>{flightLinkText(x, recommended.flight, t)}</a>)}
                </li>
              ))}
            </ol>
            <p className="mt-2 text-xs text-slate-600">
              {t("Checked bags included: {n}", { n: recommended.flight.bagsIncluded })} · {t("extra bag ≈ {amount} per flight", { amount: money(recommended.flight.bagFeeEach) })} ·{" "}
              {recommended.flight.refundable ? t("refundable") : t("non-refundable, change fees apply")}
            </p>
            {test ? (
              <p className="mt-2 rounded bg-amber-50 p-2 text-xs text-amber-900">{links.length ? t("These are test flights from our supplier, not flights on sale. No airline or search site will show them. The link searches the same route and dates.") : t("Test flights, not on sale")}</p>
            ) : named && links.length > 0 && (
              <p className="mt-1 text-xs text-slate-500">{t("The search opens filled in with your airports, dates and travellers. Pick the flight numbers above, then book with the airline or an agent Google lists.")}</p>
            )}
            {links.length === 1 && <a href={links[0].url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-semibold text-brand underline">{flightLinkText(links[0], recommended.flight, t)}</a>}
          </div>}
          <div className="card">
            <h3 className="font-semibold">{t("Stays & getting around")}</h3>
            {check.ownFlights && <p className="mt-2 text-xs text-slate-500">{t("You have your own flights, so they aren't in these totals. The first night is the day you land. Check that your arrival and departure times fit the plan.")}</p>}
            {recommended.hotels[0]?.checkin > check.departDate && <p className="mt-2 text-xs text-slate-500">{t(recommended.hotels[0].home ? "You land on {date}, so your first night in the apartment or house is that night. Any night before it is spent travelling." : "You land on {date}, so your first hotel night is that night. Any night before it is spent travelling.", { date: dayMonthYear(recommended.hotels[0].checkin) })}</p>}
            <ul className="mt-2 space-y-2">
              {recommended.hotels.map((h) => (
                <li key={h.city + h.checkin} className="text-sm text-slate-600">
                  <b>{t(h.city)}</b>, {t(h.nights > 1 ? "{n} nights from {date}" : "{n} night from {date}", { n: h.nights, date: dayMonthYear(h.checkin) })}:{" "}
                  {h.address ? (
                    <>
                      <b>{h.name}</b> ({say(levelText(h))}), {h.address}.{h.home?.unit ? ` ${unitText(h, t)}.` : ""}{h.board ? ` ${h.board}.` : ""}{" "}
                      {t(h.refundable ? "Free cancellation" : "Non-refundable")}.{" "}
                      <a href={h.bookingUrl} target="_blank" rel="noopener noreferrer sponsored" className="text-xs font-semibold text-brand underline">{t(stayLinkText(h))}</a>
                    </>
                  ) : (
                    <>
                      {say(h.name)}, {say(h.area)}. {cap(say(h.proximity))}.{" "}
                      <a href={h.bookingUrl} target="_blank" rel="noopener noreferrer sponsored" className="text-xs font-semibold text-brand underline">{t(stayLinkText(h))}</a>
                      {h.home?.compareUrl && <> · <a href={h.home.compareUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand underline">{t("Compare on Airbnb")}</a></>}
                    </>
                  )}
                </li>
              ))}
            </ul>
            {recommended.hops.length > 0 && (
              <ul className="mt-3 space-y-1 border-t pt-3">
                {recommended.hops.map((h, i) => (
                  <li key={i} className="text-sm text-slate-600">
                    {dayMonthYear(h.date)}: {say(h.label)}, {t("about {n}h", { n: Math.max(1, Math.round(hopMinutes(h) / 60)) })}, ≈ {money(h.price)}{" "}
                    <a href={hopUrl(h, check.adults)} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand underline">{t(HOP_LINK_TEXT[h.mode])}</a>
                  </li>
                ))}
              </ul>
            )}
            {recommended.car && (
              <p className="mt-3 border-t pt-3 text-sm text-slate-600">
                <b>{t("Hire car:")}</b> {say(recommended.car.label)}. {say(recommended.car.breakdown)}.{" "}
                <a href={recommended.car.bookingUrl} target="_blank" rel="noopener noreferrer sponsored" className="text-xs font-semibold text-brand underline">{t("Compare car hire")}</a>
              </p>
            )}
            <p className="mt-3 border-t pt-3 text-sm">{say(recommended.transfer.label)}</p>
            <p className="text-sm text-slate-600">{t(recommended.hotels[0]?.home ? "Estimated airport to your stay: ~{n} minutes" : "Estimated airport to hotel: ~{n} minutes", { n: recommended.transfer.minutes })}</p>
            {transport ? <Items items={transport} money={money} free={t("Free")} /> : recommended.transfer.bookingUrl && (
              <a href={recommended.transfer.bookingUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm font-semibold text-brand underline">{t("Route on map")}</a>
            )}
          </div>
        </section>
      )}

      {itinerary && itinerary.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">{t("Day-by-day plan")}</h2>
          <ol className="grid gap-3 md:grid-cols-2">
            {itinerary.map((d) => (
              <li key={d.day} className="card">
                <p className="text-xs font-semibold uppercase text-brand">{t("Day {n}", { n: d.day })}{d.city ? ` · ${t(d.city)}` : ""}</p>
                <p className="font-semibold">{say(d.title)}</p>
                <dl className="mt-2 space-y-1 text-sm text-slate-700">
                  <div><dt className="inline font-semibold">{t("Morning")}: </dt><dd className="inline">{say(d.morning)}</dd></div>
                  <div><dt className="inline font-semibold">{t("Afternoon")}: </dt><dd className="inline">{say(d.afternoon)}</dd></div>
                  <div><dt className="inline font-semibold">{t("Evening")}: </dt><dd className="inline">{say(d.evening)}</dd></div>
                </dl>
                {d.advanceBooking.length > 0 && <p className="mt-2 text-xs font-semibold text-accent">{t("Book ahead:")} {d.advanceBooking.map(say).join(", ")}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}

      {recommended && recommended.activities.some((a) => a.leadTimeWarning) && (
        <section className="card border-accent/40">
          <h3 className="font-semibold">{t("Booking lead-time warnings")}</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {recommended.activities.filter((a) => a.leadTimeWarning).map((a) => (
              <li key={a.id}><a href={a.bookingUrl} target="_blank" rel="noopener noreferrer sponsored" className="font-semibold text-brand underline">{say(a.title)}</a>: {say(a.leadTimeWarning!)}</li>
            ))}
          </ul>
        </section>
      )}

      <CheckList lang={lang} checks={checks} />

      <InsightList lang={lang} insights={insights} title={t("Money, watch-outs and what to do if plans change")} />

      {entry && (
        <section className="card">
          <h3 className="font-semibold">{t("Entry & transit compliance")}</h3>
          <dl className="mt-2 grid gap-2 text-sm md:grid-cols-2">
            <div><dt className="font-semibold">{t("Passport validity")}</dt><dd className="text-slate-700">{say(entry.passportValidity)}</dd></div>
            <div><dt className="font-semibold">{t("Visa")}</dt><dd className="text-slate-700">{say(entry.visa)}</dd></div>
            <div><dt className="font-semibold">{t("Transit at layover hubs")}</dt><dd className="text-slate-700">{say(entry.transit)}</dd></div>
            <div><dt className="font-semibold">{t("Tourist tax")}</dt><dd className="text-slate-700">{say(entry.touristTax)}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-slate-500">{t("Always confirm entry rules with the official government or airline source before you travel.")}</p>
        </section>
      )}
    </div>
  );
}
