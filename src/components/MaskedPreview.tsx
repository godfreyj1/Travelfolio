import { translator } from "@/i18n";
import { sayer } from "@/i18n/stored";
import { fmt } from "@/lib/currency";
import { homeLevel } from "@/lib/stay";
import type { Lang } from "@/lib/i18n";
import { findPlace } from "@/lib/world";
import { CABIN_LABEL } from "@/lib/labels";
import { hopMinutes } from "@/lib/providers/hop-links";
import { legSummary } from "@/lib/timefmt";
import type { BudgetCheckInput, Insight, PlanOption } from "@/lib/types";
import InsightList from "./InsightList";

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/**
 * Free preview of the Blueprint: real numbers and the shape of each option,
 * with airline, flight numbers, hotel names and booking links held back
 * until purchase.
 */
export default function MaskedPreview({ check, options, insights = [], note, lang = "en" }: { check: BudgetCheckInput; options: PlanOption[]; insights?: Insight[]; note?: string; lang?: Lang }) {
  const t = translator(lang);
  const say = sayer(lang);
  const c = check.currency;
  const money = (n: number) => fmt(n, c, lang);
  const city = (code: string) => t(findPlace(code)?.city ?? code);
  if (!options.length) {
    return <div className="card text-sm">{t("We couldn't find flights for this trip that meet your routing rules. Try flexible routing, a different flight pattern or other dates.")}</div>;
  }
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        {options.map((o) => {
          const amt = (cat: string) => o.lines.find((l) => l.category === cat)?.amount ?? 0;
          const cabin = o.flight.cabinOut === o.flight.cabinBack ? t(CABIN_LABEL[o.flight.cabinOut]) : t("{out} out, {home} home", { out: t(CABIN_LABEL[o.flight.cabinOut]), home: t(CABIN_LABEL[o.flight.cabinBack]) });
          const nights = o.hotels.reduce((s, h) => s + h.nights, 0);
          return (
            <section key={o.key} className={`card flex flex-col ${o.key === "balanced" ? "border-brand ring-2 ring-brand/20" : ""}`}>
              <h3 className="font-semibold">{say(o.title)}</h3>
              <p className="mt-1 font-mono text-2xl font-bold text-brand">{money(o.total)}</p>
              <p className={`text-xs ${o.underCapBy >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                {t(o.underCapBy >= 0 ? "{amount} under your cap" : "{amount} over your cap", { amount: money(Math.abs(o.underCapBy)) })}
              </p>

              <dl className="mt-4 space-y-3 text-sm">
                {!check.ownFlights && <div>
                  <dt className="flex justify-between font-semibold"><span>{t("{n} flights", { n: o.flight.legs.length })} · {cabin}</span><span className="font-mono">{money(amt("flights"))}</span></dt>
                  {o.flight.legs.map((l, i) => (
                    <dd key={i} className="text-xs text-slate-600"><b>{city(l.from)} → {city(l.to)}</b>: {legSummary(l.times, false, lang, t)}{l.via && ` · ${t("connects in {city}", { city: city(l.via) })}`}</dd>
                  ))}
                  <dd className="text-xs text-slate-600">{o.flight.bagsIncluded ? t("{n} checked bag included", { n: o.flight.bagsIncluded }) : t("Checked bag added to the price")}</dd>
                </div>}
                <div>
                  <dt className="flex justify-between font-semibold"><span>{o.hotels[0].home ? t("Apartment or house · {level}, {nights} nights", { level: t(homeLevel(o.hotels[0].stars)), nights }) : t("Stay · {stars}-star, {nights} nights", { stars: o.hotels[0].stars, nights })}</span><span className="font-mono">{money(amt("lodging"))}</span></dt>
                  {o.hotels.map((h) => (
                    <dd key={h.city} className="text-xs text-slate-600">{o.hotels.length > 1 ? <b>{t(h.city)} ({t("{n}n", { n: h.nights })}): </b> : null}{cap(say(h.proximity))}</dd>
                  ))}
                </div>
                {o.hops.length > 0 && (
                  <div>
                    <dt className="flex justify-between font-semibold"><span>{t("Between cities")}</span><span className="font-mono">{money(amt("intercity"))}</span></dt>
                    {o.hops.map((h, i) => (
                      <dd key={i} className="text-xs text-slate-600">{t(h.mode === "rail" ? "Train" : h.mode === "coach" ? "Coach" : h.mode === "ferry" ? "Ferry" : "Short flight")} {city(h.from)} → {city(h.to)}, {t("about {n}h", { n: Math.max(1, Math.round(hopMinutes(h) / 60)) })}</dd>
                    ))}
                  </div>
                )}
                {o.car && (
                  <div>
                    <dt className="flex justify-between font-semibold"><span>{t("Car hire")} · {t(o.car.days > 1 ? "{n} days" : "{n} day", { n: o.car.days })}</span><span className="font-mono">{money(amt("car"))}</span></dt>
                    <dd className="text-xs text-slate-600">{say(o.car.label)}</dd>
                  </div>
                )}
                <div>
                  <dt className="flex justify-between font-semibold"><span>{t("Getting around")}</span><span className="font-mono">{money(amt("transport"))}</span></dt>
                  <dd className="text-xs text-slate-600">{say(o.transfer.label)}</dd>
                </div>
                <div>
                  <dt className="flex justify-between font-semibold"><span>{t("Sightseeing")}</span><span className="font-mono">{money(amt("sightseeing"))}</span></dt>
                  <dd className="text-xs text-slate-600">{o.activities.length ? t(o.activities.length > 1 ? "{n} pre-booked experiences matched to your trip" : "{n} pre-booked experience matched to your trip", { n: o.activities.length }) : t("Free walks, parks and markets")}</dd>
                </div>
                {amt("extras") > 0 && (
                  <div>
                    <dt className="flex justify-between font-semibold"><span>{t("Extras you included")}</span><span className="font-mono">{money(amt("extras"))}</span></dt>
                  </div>
                )}
                <div>
                  <dt className="flex justify-between font-semibold"><span>{t("FX & price buffer")}</span><span className="font-mono">{money(amt("buffer"))}</span></dt>
                </div>
              </dl>
            </section>
          );
        })}
      </div>
      <InsightList lang={lang} insights={insights} title={t("Tips for your dates")} />
      <p className="rounded-xl bg-brand-mist px-4 py-3 text-xs text-slate-700">
        {note ?? t(check.ownFlights ? "Names of stays, the day-by-day plan, money and safety notes, and every booking link unlock when you buy the Blueprint. Your own flights aren't in these totals. Your final Blueprint is refined with the details you give below and checked automatically." : "Airlines, flight numbers and exact times, names of stays, the day-by-day plan, money and safety notes, and every booking link unlock when you buy the Blueprint. Times shown are approximate. Your final Blueprint is refined with the details you give below and checked automatically.")}
      </p>
    </div>
  );
}
